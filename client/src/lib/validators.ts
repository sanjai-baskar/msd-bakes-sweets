import { z } from 'zod';

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^(\+91)?[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number');

export const pincodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'Enter a 6-digit pincode');

export const utrSchema = z
  .string()
  .trim()
  .regex(/^\d{12}$/, 'Enter the 12-digit UTR / UPI reference number');
