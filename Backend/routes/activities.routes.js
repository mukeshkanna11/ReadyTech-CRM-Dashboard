import express from "express";
import auth from "../middlewares/auth.js";
import role from "../middlewares/role.js";
import validateObjectId from "../middlewares/validateObjectId.js";
import { activityAccess, leadAccess } from "../utils/recordAccess.js";
const adminOnly = role("admin");

import {
  getActivities,
  getActivity,
  createActivity,
  updateActivity,
  completeActivity,
  deleteActivity,
  getActivityStats,
  getLeadTimeline,
} from "../controllers/activity.controller.js";

const router = express.Router();

/* =========================================================
   DASHBOARD STATS

   IMPORTANT:
   This MUST come before /:id
========================================================= */

router.get(
  "/dashboard/stats/summary",
  auth,
  getActivityStats
);

/* =========================================================
   LEAD TIMELINE

   Example:
   GET /api/activities/lead/64abc.../timeline
========================================================= */

router.get(
  "/lead/:leadId/timeline",
  auth,
  validateObjectId,
  leadAccess("leadId"),
  getLeadTimeline
);

/* =========================================================
   GET ALL ACTIVITIES

   Filters:
   ?lead=
   ?opportunity=
   ?assignedTo=
   ?type=
   ?done=
   ?priority=
   ?search=
   ?fromDate=
   ?toDate=
   ?page=
   ?limit=
========================================================= */

router.get(
  "/",
  auth,
  getActivities
);

/* =========================================================
   GET SINGLE ACTIVITY
========================================================= */

router.get(
  "/:id",
  auth,
  validateObjectId,
  activityAccess(),
  getActivity
);

/* =========================================================
   CREATE ACTIVITY
========================================================= */

router.post(
  "/",
  auth,
  createActivity
);

/* =========================================================
   UPDATE ACTIVITY
========================================================= */

router.put(
  "/:id",
  auth,
  validateObjectId,
  activityAccess(),
  updateActivity
);

/* =========================================================
   COMPLETE ACTIVITY
========================================================= */

router.patch(
  "/:id/complete",
  auth,
  validateObjectId,
  activityAccess(),
  completeActivity
);

/* =========================================================
   DELETE ACTIVITY
========================================================= */

router.delete(
  "/:id",
  auth,
  validateObjectId,
  adminOnly,
  deleteActivity
);

export default router;