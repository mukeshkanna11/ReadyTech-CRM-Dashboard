import express from "express";
import auth from "../middlewares/auth.js";
import role from "../middlewares/role.js";
import validateObjectId from "../middlewares/validateObjectId.js";
const staff = role("admin", "employee");
const adminOnly = role("admin");
import rateLimit from "express-rate-limit";
/* Public enquiry form: per-IP cap (each submit emails the visitor + the company) */
const publicLeadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: "Too many enquiries from this network. Please try again later." },
});

import {
  createLead,
  createPublicLead,
  listLeads,
  getLead,
  updateLead,
  deleteLead,
  convertLead,
  getLeadTimeline,
} from "../controllers/leads.controller.js";
import { sendLeadMessage } from "../controllers/leadMessage.controller.js";
import { leadAccess } from "../utils/recordAccess.js";

const router = express.Router();

router.get("/", auth, staff, listLeads);
router.post("/", auth, staff, createLead);
router.post("/public", publicLeadLimiter, createPublicLead);

router.get("/:id", auth, staff, validateObjectId, leadAccess(), getLead);
router.put("/:id", auth, staff, validateObjectId, leadAccess(), updateLead);
router.delete("/:id", auth, adminOnly, validateObjectId, deleteLead);

router.post("/:id/convert", auth, staff, validateObjectId, leadAccess(), convertLead);
router.get("/:id/timeline", auth, staff, validateObjectId, leadAccess(), getLeadTimeline);
router.post("/:id/message", auth, staff, validateObjectId, leadAccess(), sendLeadMessage);

export default router;