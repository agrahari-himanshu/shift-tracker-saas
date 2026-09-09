import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { startOfWeekInTimezone } from '../common/time/restaurant-time';

/**
 * TDD §8.5 — Weekly hour cap enforcement. `Staff.weeklyHourCap` has existed since Phase 2
 * (validated/displayed) but nothing computed against it until now. Consistent with §1's "one
 * real value, never hidden" principle and §8.4's alert-not-block pattern for abandoned shifts,
 * a cap breach is a visibility signal only — it never alters `paidMinutes` or blocks a punch.
 */
@Injectable()
export class WeeklyHourCapService {
  constructor(private prisma: PrismaService) {}

  // Sums paidMinutes across closed TimeLogs for this staff member within the current
  // restaurant-local week (Monday 00:00 → now); excludes the TimeLog currently being closed.
  async getWeekToDatePaidMinutes(staffId: string, restaurantTimezone: string, excludeTimeLogId: string): Promise<number> {
    const weekStart = startOfWeekInTimezone(new Date(), restaurantTimezone); // Monday 00:00, restaurant-local
    const rows = await this.prisma.timeLog.aggregate({
      where: { staffId, clockInAt: { gte: weekStart }, id: { not: excludeTimeLogId }, isDeleted: false },
      _sum: { paidMinutes: true },
    });
    return rows._sum.paidMinutes ?? 0;
  }
}
