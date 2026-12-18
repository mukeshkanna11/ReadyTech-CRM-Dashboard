// Record-level access for CRM staff. Admins keep workspace-wide access;
// every other role (employees) only reaches records they own or are
// assigned to. Workspace isolation is still applied by the scope plugin.
//   Lead:        owner (ObjectId) | assignedTo (user id stored as String)
//   Opportunity: createdBy | assignedTo | its lead is accessible
//   Activity:    createdBy | assignedTo
import mongoose from "mongoose";
import Lead from "../models/Lead.js";
import Opportunity from "../models/Opportunity.js";
import Activity from "../models/Activity.js";

export const isAdmin = (user) => user?.role === "admin";

const idOf = (v) => String(v?._id ?? v ?? "");

export const leadAccessFilter = (user) =>
  isAdmin(user)
    ? {}
    : { $or: [{ owner: user._id }, { assignedTo: String(user._id) }] };

export const canAccessLead = (user, lead) =>
  isAdmin(user) ||
  idOf(lead?.owner) === String(user._id) ||
  idOf(lead?.assignedTo) === String(user._id);

export const activityAccessFilter = (user) =>
  isAdmin(user)
    ? {}
    : { $or: [{ createdBy: user._id }, { assignedTo: user._id }] };

export const canAccessActivity = (user, activity) =>
  isAdmin(user) ||
  idOf(activity?.createdBy) === String(user._id) ||
  idOf(activity?.assignedTo) === String(user._id);

export const opportunityAccessFilter = async (user) => {
  if (isAdmin(user)) return {};
  const leadIds = await Lead.find(leadAccessFilter(user)).distinct("_id");
  return {
    $or: [
      { createdBy: user._id },
      { assignedTo: user._id },
      { lead: { $in: leadIds } },
    ],
  };
};

export const canAccessOpportunity = async (user, opp) => {
  if (isAdmin(user)) return true;
  if (idOf(opp?.createdBy) === String(user._id)) return true;
  if (idOf(opp?.assignedTo) === String(user._id)) return true;
  if (!opp?.lead) return false;
  const lead = await Lead.findById(idOf(opp.lead)).select("owner assignedTo").lean();
  return Boolean(lead) && canAccessLead(user, lead);
};

/* Combine an existing query with an access filter without clobbering $or */
export const withAccess = (query, filter) =>
  Object.keys(filter).length ? { $and: [query, filter] } : query;

const denied = (res) =>
  res.status(403).json({ success: false, message: "You do not have access to this record" });

/* Route guards (run after auth). Invalid ids and missing records fall
   through so the handler keeps its existing 400/404 responses. */
const guard = (load, check, param = "id") => async (req, res, next) => {
  try {
    if (isAdmin(req.user)) return next();
    const id = req.params[param];
    if (!mongoose.Types.ObjectId.isValid(id)) return next();
    const doc = await load(id);
    if (!doc) return next();
    if (!(await check(req.user, doc))) return denied(res);
    return next();
  } catch (error) {
    console.error("RECORD ACCESS ERROR:", error.message);
    return res.status(500).json({ success: false, message: "Authorization error" });
  }
};

export const leadAccess = (param = "id") =>
  guard((id) => Lead.findById(id).select("owner assignedTo").lean(), canAccessLead, param);

export const opportunityAccess = (param = "id") =>
  guard((id) => Opportunity.findById(id).select("createdBy assignedTo lead").lean(), canAccessOpportunity, param);

export const activityAccess = (param = "id") =>
  guard((id) => Activity.findById(id).select("createdBy assignedTo").lean(), canAccessActivity, param);
