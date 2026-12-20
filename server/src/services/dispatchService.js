import prisma from "../config/db.js";

/**
 * Assign an appointment to the lab technician with the fewest active appointments
 * (prevents single-technician load hotspots).
 */
export async function pickLeastLoadedTechnician() {
  const techs = await prisma.user.findMany({
    where: { role: "LAB_TECHNICIAN" },
    select: {
      id: true,
      _count: {
        select: {
          assignedAppointments: {
            where: { status: { in: ["REQUESTED", "CONFIRMED"] } },
          },
        },
      },
    },
  });

  if (!techs.length) return null;

  techs.sort((a, b) => a._count.assignedAppointments - b._count.assignedAppointments);
  return techs[0].id;
}
