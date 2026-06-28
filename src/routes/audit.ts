import { Router } from "express";
import { reconstructDeviceStateAt, getRecentAggregates } from "../db/database";

export const auditRouter = Router();

// Point-in-time reconstruction: GET /api/audit/:deviceId?at=<epochMs>
auditRouter.get("/audit/:deviceId", (req, res) => {
  const { deviceId } = req.params;
  const at = req.query.at ? Number(req.query.at) : Date.now();
  res.json(reconstructDeviceStateAt(deviceId, at));
});

auditRouter.get("/aggregates/:sensorType", (req, res) => {
  const { sensorType } = req.params;
  res.json(getRecentAggregates(sensorType));
});
