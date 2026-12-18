import express from "express";

import {
  getEmployees,
  getMyEmployee,
  getEmployeeById,
  createEmployee,
  updateEmployee,
  deleteEmployee,
} from "../../controllers/hr/employee.controller.js";

const router = express.Router();

router.get("/", getEmployees);
// GET /api/hr/employees/me — caller's own linked profile (must stay before "/:id")
router.get("/me", getMyEmployee);
router.get("/:id", getEmployeeById);
// PATCH /api/hr/employees/:id
router.patch("/:id", updateEmployee);
router.post("/", createEmployee);
router.put("/:id", updateEmployee);
router.delete("/:id", deleteEmployee);

export default router;