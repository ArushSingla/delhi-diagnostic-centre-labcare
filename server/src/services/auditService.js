import prisma from "../config/db.js";

export async function audit(actorUserId, action, resource, resourceId) {
  try {
    return await prisma.auditLog.create({
      data: {
        actorUserId: actorUserId || null,
        action,
        resource,
        resourceId: String(resourceId),
      },
    });
  } catch (err) {
    console.error("Audit log error:", err.message);
    return null;
  }
}
