// import { Injectable, Logger } from '@nestjs/common';
// import { Cron } from '@nestjs/schedule';
// import { LeaveStage } from '@prisma/client';
// import { PrismaService } from 'src/config/prisma/prisma.service';
// import { LeaveCasesService } from '../../leave-cases/leave-cases.service';

// const TZ = 'Asia/Manila';

// // Must match your LeaveRequestStatus value for an approved extension
// const APPROVED_EXTENSION_STATUS = 'approved';

// @Injectable()
// export class LeaveAutoCloseService {
//   private readonly logger = new Logger(LeaveAutoCloseService.name);
//   private running = false;

//   constructor(
//     private readonly prisma: PrismaService,
//     private readonly leaveCasesService: LeaveCasesService,
//   ) {}

//   /** Every hour on the hour, Philippine time. */
//   @Cron('0 * * * *', { name: 'leave-auto-close', timeZone: TZ })
//   async handleAutoClose() {
//     if (this.running) return;
//     this.running = true;

//     try {
//       const result = await this.closeDueLeaves();
//       if (result.total > 0) {
//         this.logger.log(
//           `Auto-close: ${result.closed}/${result.total} closed, ${result.failed} failed`,
//         );
//       }
//     } catch (err) {
//       this.logger.error('Auto-close run failed', err as Error);
//     } finally {
//       this.running = false;
//     }
//   }

//   async closeDueLeaves(now = new Date()) {
//     const candidates = await this.prisma.hrLeaveRequest.findMany({
//       where: {
//         is_active: true,
//         stage: LeaveStage.leave_monitoring,
//         return_date: {
//           not: null,
//           lte: new Date(now.getTime() + 24 * 3600 * 1000),
//         },
//       },
//       select: {
//         id: true,
//         return_date: true,
//         hr_extended_leave_request: {
//           where: {
//             is_active: true,
//             extended_leave_request_status: APPROVED_EXTENSION_STATUS as any,
//           },
//           select: { return_date: true },
//         },
//       },
//     });

//     const due = candidates.filter((c) => {
//       const effectiveReturn = this.effectiveReturnDate(
//         c.return_date!,
//         c.hr_extended_leave_request.map((e) => e.return_date),
//       );
//       return this.dueAt(effectiveReturn) <= now;
//     });

//     let closed = 0;
//     let failed = 0;
//     const skipped: { id: string; reason: string }[] = [];

//     for (const leave of due) {
//       try {
//         await this.leaveCasesService.closeLeaveRequest(
//           leave.id,
//           null,
//           // {},
//           { autoClosed: true },
//         );
//         closed++;
//       } catch (err: any) {
//         if (err?.status === 409 || err?.status === 400) {
//           skipped.push({ id: leave.id, reason: err.message });
//           this.logger.warn(`Skipped ${leave.id}: ${err.message}`);
//         } else {
//           failed++;
//           this.logger.error(`Failed to auto-close ${leave.id}`, err);
//         }
//       }
//     }

//     return {
//       now: now.toISOString(),
//       candidates: candidates.length,
//       total: due.length,
//       closed,
//       failed,
//       skipped,
//     };
//   }

//   private effectiveReturnDate(
//     original: Date,
//     extensionReturns: (Date | null)[],
//   ) {
//     return extensionReturns.reduce<Date>(
//       (latest, d) => (d && d > latest ? d : latest),
//       original,
//     );
//   }

//   /** 9:00 AM Manila time on the Manila calendar date of the return date. */
//   private dueAt(returnDate: Date): Date {
//     const ymd = returnDate.toLocaleDateString('en-CA', { timeZone: TZ });
//     return new Date(`${ymd}T09:00:00+08:00`);
//   }
// }
