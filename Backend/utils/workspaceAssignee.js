// CRM `assignedTo` must point at a user of the active workspace.
// User is not covered by the workspace scope plugin, so both the write
// check and the populate below apply activeUserScope() explicitly.
import mongoose from "mongoose";
import User from "../models/User.js";
import { activeUserScope } from "./workspaceContext.js";

export const ASSIGNEE_ERROR = {
  success: false,
  message: "Assigned user not found in this workspace",
};

/* Empty = unassigned (allowed). Works for ObjectId fields and for
   Lead.assignedTo, which stores the user id as a String. */
export const isWorkspaceAssignee = async (value) => {
  const id = String(value?._id ?? value ?? "").trim();
  if (!id) return true;
  if (!mongoose.Types.ObjectId.isValid(id)) return false;
  return Boolean(await User.exists({ $and: [{ _id: id }, activeUserScope()] }));
};

/* Populate assignedTo only when the user belongs to the active workspace;
   anyone else populates as null, so their name/email is never returned. */
export const assigneePopulate = (select) => ({
  path: "assignedTo",
  select,
  match: activeUserScope(),
});
