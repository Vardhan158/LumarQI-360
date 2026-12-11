import type { RequestHandler } from 'express';
import { z } from 'zod';
export const scopeSchema=z.object({tenantId:z.string().uuid(),projectId:z.string().uuid()}).strict();
export type Scope=z.infer<typeof scopeSchema>;
export interface MembershipStore { permissions(subject:string,scope:Scope):Promise<readonly string[]>; }
export function authorize(store:MembershipStore,permission:string):RequestHandler {
 return async(req,res,next)=>{try {const scope=scopeSchema.safeParse({tenantId:req.params.tenantId,projectId:req.params.projectId});const subject:unknown=res.locals.subject;
 if(typeof subject!=='string'){res.sendStatus(401);return;} if(!scope.success){res.sendStatus(400);return;}
 const grants=await store.permissions(subject,scope.data);if(!grants.includes(permission)){res.sendStatus(403);return;}res.locals.scope=scope.data;next();}catch(error){next(error);}};
}
