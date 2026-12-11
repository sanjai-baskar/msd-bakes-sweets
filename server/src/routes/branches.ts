import { Router } from 'express';
import { Branch } from '../models/Branch';
import { getSettings } from '../services/settingsService';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const branches = await Branch.find({ isActive: true }).sort({ name: 1 }).lean();
    res.json({ data: branches });
  } catch (err) {
    next(err);
  }
});

router.get('/suggest', async (req, res, next) => {
  try {
    const pincode = typeof req.query.pincode === 'string' ? req.query.pincode.trim() : '';
    if (!pincode) {
      return res.json({ data: null });
    }
    const branch = await Branch.findOne({
      isActive: true,
      servicePincodes: pincode
    }).lean();
    res.json({ data: branch || null });
  } catch (err) {
    next(err);
  }
});

router.get('/public-config', async (_req, res, next) => {
  try {
    const settings = await getSettings();
    res.json({
      data: {
        brandName: settings.brandName,
        gstPercent: settings.gstPercent,
        egglessSurchargePerKg: settings.egglessSurchargePerKg,
        minOrderAmount: settings.minOrderAmount,
        upiProofWindowMinutes: settings.upiProofWindowMinutes,
        maxProofAttempts: settings.maxProofAttempts,
        codEnabled: settings.codEnabled,
        upiEnabled: settings.upiEnabled,
        currency: settings.currency,
        leadTimeHours: settings.leadTimeHours
      }
    });
  } catch (err) {
    next(err);
  }
});

export default router;
