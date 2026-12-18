import Lead from "../../models/Lead.js";
import Opportunity from "../../models/Opportunity.js";
import Activity from "../../models/Activity.js";
import User from "../../models/User.js";
import { activeUserScope } from "../../utils/workspaceContext.js";

const CRM_MODELS = {
  Lead,
  Opportunity,
  Activity,
};

const PROTECTED_FIELDS = new Set([
  "_id",
  "id",
  "__v",
  "workspace",
  "createdBy",
  "updatedBy",
  "owner",
  "assignedTo",
  "status",
  "stage",
  "statusHistory",
  "createdAt",
  "updatedAt",
]);

const LEAD_STATUSES = [
  "New",
  "Contacted",
  "Qualified",
  "Proposal",
  "Negotiation",
  "Won",
  "Lost",
  "Closed",
];

const OPPORTUNITY_STAGES = [
  "Prospecting",
  "Qualification",
  "Needs Analysis",
  "Value Proposition",
  "Proposal",
  "Negotiation",
  "Closed Won",
  "Closed Lost",
];

const requireRecordId = (recordId, module) => {
  if (!recordId || !/^[a-f\d]{24}$/i.test(String(recordId))) {
    throw new Error(`${module} action requires a valid recordId`);
  }
  return String(recordId);
};

const getCrmModel = (module) => {
  const Model = CRM_MODELS[module];
  if (!Model) {
    throw new Error(`Automation actions are not enabled for module: ${module}`);
  }
  return Model;
};

const findWorkspaceUser = async (userId) => {
  if (!userId || !/^[a-f\d]{24}$/i.test(String(userId))) {
    throw new Error("A valid workspace user ID is required");
  }

  const user = await User.findOne({
    ...activeUserScope(),
    _id: userId,
  }).select("_id").lean();

  if (!user) {
    throw new Error("Assigned user does not belong to the active workspace");
  }

  return user;
};

const updateCrmRecord = async ({ Model, recordId, field, value }) => {
  if (
    typeof field !== "string" ||
    !field.trim() ||
    field.includes(".") ||
    field.startsWith("$") ||
    PROTECTED_FIELDS.has(field)
  ) {
    throw new Error("Invalid or protected field for updateField");
  }

  const schemaPath = Model.schema.path(field);
  if (!schemaPath || schemaPath.options?.immutable) {
    throw new Error(`Field "${field}" cannot be updated by automation`);
  }

  const updated = await Model.findOneAndUpdate(
    { _id: recordId },
    { $set: { [field]: value } },
    { new: true, runValidators: true }
  );

  if (!updated) {
    throw new Error("CRM record not found in the active workspace");
  }

  return updated;
};

export const executeAction = async ({
  action,
  record,
  module,
  recordId,
  userId,
}) => {
  const config = action?.config || {};

  switch (action?.type) {
    case "updateField": {
      const id = requireRecordId(recordId, module);
      const Model = getCrmModel(module);

      if (!Object.prototype.hasOwnProperty.call(config, "value")) {
        throw new Error("updateField requires a value");
      }

      const updated = await updateCrmRecord({
        Model,
        recordId: id,
        field: config.field,
        value: config.value,
      });

      return {
        success: true,
        message: `Field "${config.field}" updated`,
        data: { recordId: String(updated._id), field: config.field },
      };
    }

    case "assignOwner": {
      const id = requireRecordId(recordId, module);
      const Model = getCrmModel(module);
      const targetUser = await findWorkspaceUser(config.userId);

      let update;
      if (module === "Lead") {
        update = {
          owner: targetUser._id,
          assignedTo: String(targetUser._id),
        };
      } else if (module === "Opportunity" || module === "Activity") {
        update = { assignedTo: targetUser._id };
      } else {
        throw new Error(`Owner assignment is not supported for ${module}`);
      }

      const updated = await Model.findOneAndUpdate(
        { _id: id },
        { $set: update },
        { new: true, runValidators: true }
      );

      if (!updated) {
        throw new Error("CRM record not found in the active workspace");
      }

      return {
        success: true,
        message: "Record assigned successfully",
        data: { recordId: String(updated._id), userId: String(targetUser._id) },
      };
    }

    case "changeStatus": {
      if (module !== "Lead") {
        throw new Error("changeStatus is currently supported only for Leads");
      }

      const id = requireRecordId(recordId, module);
      const status = String(config.status || "").trim();

      if (!LEAD_STATUSES.includes(status)) {
        throw new Error(`Invalid Lead status: ${status || "(empty)"}`);
      }

      const lead = await Lead.findOneAndUpdate(
        { _id: id },
        {
          $set: { status },
          $push: {
            statusHistory: {
              status,
              changedBy: userId || null,
              changedAt: new Date(),
            },
          },
        },
        { new: true, runValidators: true }
      );

      if (!lead) {
        throw new Error("Lead not found in the active workspace");
      }

      return {
        success: true,
        message: `Lead status changed to ${status}`,
        data: { recordId: String(lead._id), status },
      };
    }

    case "changeStage": {
      if (module !== "Opportunity") {
        throw new Error("changeStage is currently supported only for Opportunities");
      }

      const id = requireRecordId(recordId, module);
      const stage = String(config.stage || "").trim();

      if (!OPPORTUNITY_STAGES.includes(stage)) {
        throw new Error(`Invalid Opportunity stage: ${stage || "(empty)"}`);
      }

      const opportunity = await Opportunity.findOneAndUpdate(
        { _id: id },
        { $set: { stage } },
        { new: true, runValidators: true }
      );

      if (!opportunity) {
        throw new Error("Opportunity not found in the active workspace");
      }

      return {
        success: true,
        message: `Opportunity stage changed to ${stage}`,
        data: { recordId: String(opportunity._id), stage },
      };
    }

    case "createTask": {
      if (module !== "Lead" && module !== "Opportunity") {
        throw new Error("Task creation is currently supported for Leads and Opportunities");
      }

      const id = requireRecordId(recordId, module);
      if (!userId) {
        throw new Error("Task creation requires the automation actor userId");
      }

      const title = String(config.title || "").trim();
      if (!title) {
        throw new Error("createTask requires title");
      }

      const dueInDays = Number(config.dueInDays ?? 0);
      if (!Number.isFinite(dueInDays) || dueInDays < 0 || dueInDays > 3650) {
        throw new Error("dueInDays must be between 0 and 3650");
      }

      const Model = getCrmModel(module);
      const parent = await Model.findById(id).select("_id").lean();

      if (!parent) {
        throw new Error("Parent CRM record not found in the active workspace");
      }

      const actor = await findWorkspaceUser(String(userId));
      const assignee = config.assignedTo
        ? await findWorkspaceUser(config.assignedTo)
        : actor;

      const dueDate = new Date(Date.now() + dueInDays * 24 * 60 * 60 * 1000);

      const task = await Activity.create({
        type: "Task",
        lead: module === "Lead" ? id : null,
        opportunity: module === "Opportunity" ? id : null,
        assignedTo: assignee._id,
        createdBy: actor._id,
        dueDate,
        priority: "Medium",
        notes: title,
        done: false,
        completedAt: null,
      });

      return {
        success: true,
        message: "Task created successfully",
        data: {
          taskId: String(task._id),
          title,
          dueDate,
          recordId: id,
          module,
        },
      };
    }

    case "sendNotification": {
      const message = String(config.message || "").trim();
      if (!message) {
        throw new Error("sendNotification requires message");
      }

      // The automation execution log is the existing notification source.
      return {
        success: true,
        message: message.slice(0, 500),
      };
    }

    case "sendEmail":
      throw new Error(
        "sendEmail is not enabled yet: configure an email body/template before activating this action"
      );

    case "webhook":
      throw new Error(
        "Webhook execution is not implemented; action was not executed"
      );

    case "addTag":
    case "removeTag":
      throw new Error(
        `${action.type} is not implemented for the current CRM models`
      );

    case "createRecord":
      throw new Error("createRecord is not implemented");

    default:
      throw new Error(`Unsupported action type: ${action?.type}`);
  }
};
