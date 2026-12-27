import { z } from 'zod';
export const createAccountSchema=z.object({
  username:z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,40}$/),
  displayName:z.string().trim().min(1).max(80),
  email:z.string().trim().toLowerCase().email().max(254),
  password:z.string().min(12).refine(s=>Buffer.byteLength(s,'utf8')<=72)
}).strict();
export const loginSchema = z.object({login:z.string().trim().min(1).max(254),password:z.string().min(1).max(72).refine(s=>Buffer.byteLength(s,'utf8')<=72)});
export const mobileRefreshSchema=z.object({refresh:z.string().min(10).max(160).regex(/^[a-z0-9]+\.[A-Za-z0-9_-]+$/)}).strict();
export const pushDeviceSchema=z.object({token:z.string().max(255).regex(/^(Expo|Exponent)PushToken\[[A-Za-z0-9_-]+\]$/),foreground:z.boolean()}).strict();
export const pushForegroundSchema=z.object({active:z.boolean()}).strict();
const generationSchema=z.number().int().min(0).max(2147483646);
export const sendSchema = z.object({clientId:z.string().uuid(),content:z.string().trim().min(1).max(4000),generation:generationSchema}).strict();
export const clearMessagesSchema=z.object({generation:generationSchema,confirmation:z.literal('DELETE ALL')}).strict();
export const idSchema=z.string().regex(/^[a-z0-9]{1,32}$/);
export const messageRevisionSchema=z.object({revision:z.number().int().min(0).max(2147483647)}).strict();
export const editMessageSchema=messageRevisionSchema.extend({content:z.string().trim().min(1).max(4000)});
export const resolveMessagesSchema=z.object({ids:z.array(idSchema).min(1).max(200)}).strict();
export const updateAccountSchema=createAccountSchema.omit({password:true}).partial()
  .extend({isActive:z.boolean().optional()}).strict().refine(v=>Object.keys(v).length>0);
export const resetPasswordSchema=createAccountSchema.pick({password:true}).strict();
export const changePasswordSchema=z.object({
  currentPassword:z.string().min(1).max(72).refine(s=>Buffer.byteLength(s,'utf8')<=72),
  newPassword:createAccountSchema.shape.password,
  confirmation:z.string().min(1).max(72)
}).strict().refine(v=>v.newPassword===v.confirmation,{message:'Passwords must match.'});
export const readSchema = z.object({messageIds:z.array(z.string().min(1).max(32)).min(1).max(200)});
export const settingsSchema = z.object({soundEnabled:z.boolean().optional(),desktopEnabled:z.boolean().optional(),theme:z.enum(['system','light','dark']).optional()}).strict().refine(v=>Object.keys(v).length>0);
export const historySchema = z.object({limit:z.coerce.number().int().min(1).max(100).default(40),cursor:z.string().max(300).optional()});
export const cursorSchema = z.object({createdAt:z.string().datetime(),id:z.string().min(1).max(32)});

