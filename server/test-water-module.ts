import { prisma } from "./src/config/db.js";
import {
  createWaterScheduleService,
  listWaterSchedulesService,
  getWaterScheduleByIdService,
  rescheduleWaterScheduleService,
  cancelWaterScheduleService,
  listMunicipalWardsService,
} from "./src/services/waterSchedule.services.js";
import {
  listPlumberDispatchesService,
  getPlumberDispatchByIdService,
  startPlumberDispatchService,
  completePlumberDispatchService,
} from "./src/services/waterDispatch.services.js";
import bcrypt from "bcrypt";

async function runTestSuite() {
  console.log("=== STARTING WATER SCHEDULING & DISPATCH TEST SUITE ===\n");

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, message: string) {
    if (condition) {
      console.log(`[PASS] ${message}`);
      passed++;
    } else {
      console.error(`[FAIL] ${message}`);
      failed++;
    }
  }

  try {
    // 1. Check 15 Wards
    const wards = await listMunicipalWardsService();
    assert(wards.length >= 15, `Found ${wards.length} municipal wards (expected at least 15)`);
    assert(wards[0]?.wardNumber === 1, "Ward 1 is present and numbered correctly");

    const ward5 = wards.find(w => w.wardNumber === 5) || wards[4];
    assert(!!ward5, `Found Ward 5 (${ward5?.name})`);

    // 2. Setup or find Engineer and Plumber accounts
    const engineerRole = await prisma.role.findFirst({ where: { name: "ENGINEER" } });
    const plumberRole = await prisma.role.findFirst({ where: { name: "PLUMBER" } });
    const citizenRole = await prisma.role.findFirst({ where: { name: "CITIZEN" } });

    assert(!!engineerRole && !!plumberRole, "Roles ENGINEER and PLUMBER exist in database");

    let engineer = await prisma.user.findFirst({ where: { roleId: engineerRole!.id } });
    if (!engineer) {
      engineer = await prisma.user.create({
        data: {
          employeeId: "EMP-ENG-TEST",
          fullname: "Vikram Patil (Chief Engineer)",
          email: "engineer.test@jalseva.gov.in",
          password_hash: await bcrypt.hash("Test@1234", 10),
          mobile_no: "9988776655",
          userType: "EMPLOYEE",
          roleId: engineerRole!.id,
          isActive: true,
        }
      });
    }

    let plumber = await prisma.user.findFirst({ where: { roleId: plumberRole!.id } });
    if (!plumber) {
      plumber = await prisma.user.create({
        data: {
          employeeId: "EMP-PLUMB-TEST",
          fullname: "Ramesh Sharma (Field Plumber)",
          email: "plumber.test@jalseva.gov.in",
          password_hash: await bcrypt.hash("Test@1234", 10),
          mobile_no: "9876543210",
          userType: "EMPLOYEE",
          roleId: plumberRole!.id,
          isActive: true,
        }
      });
    }

    console.log(`\nActing as Engineer: ${engineer.fullname} (${engineer.email})`);
    console.log(`Acting as Plumber: ${plumber.fullname} (${plumber.email})\n`);

    // Clean up any test schedules for ward 5 from previous runs to keep test clean
    await prisma.waterSchedule.deleteMany({
      where: { wardId: ward5!.id, scheduledDate: new Date("2026-10-24") }
    });

    // 3. Engineer creates water supply schedule for Ward 5
    const scheduleData = {
      wardId: ward5!.id,
      scheduledDate: new Date().toISOString().split("T")[0]!,
      startTime: "06:00 AM",
      endTime: "07:30 AM",
      remarks: "Morning gravity run for Ward 5 Sector 15",
      plumberId: plumber.id,
      repeatDays: 1,
    };

    const created = await createWaterScheduleService(scheduleData, engineer.id);
    assert(!!created.id, "Engineer created schedule for Ward 5");
    assert(created.status === "SCHEDULED" || created.status === "COMPLETED", `Calculated ScheduleStatus is ${created.status}`);
    assert(created.dispatch.dispatchStatus === "PENDING", "DispatchStatus initialized as PENDING");
    assert(created.dispatch.statusLabel === "Awaiting field confirmation", "Status label correctly indicates awaiting field confirmation");

    // 4. Overlap validation
    try {
      await createWaterScheduleService(scheduleData, engineer.id);
      assert(false, "Overlapping schedule should have been rejected");
    } catch (err: any) {
      assert(err.statusCode === 409, `Overlapping schedule was rejected with 409 Conflict: ${err.message}`);
    }

    // 5. Invalid timing validation (end <= start)
    try {
      await createWaterScheduleService({
        wardId: ward5!.id,
        scheduledDate: "2026-10-25",
        startTime: "10:00 AM",
        endTime: "08:00 AM",
        plumberId: plumber.id,
      }, engineer.id);
      assert(false, "Invalid time range should have been rejected");
    } catch (err: any) {
      assert(err.statusCode === 400, "End time earlier than start time was rejected with 400 Bad Request");
    }

    // 6. Rescheduling by Engineer (Mandatory Reason)
    const rescheduleResult = await rescheduleWaterScheduleService(
      created.id,
      {
        newStartTime: "07:00 AM",
        newEndTime: "08:30 AM",
        reason: "Feeder valve maintenance delayed opening",
      },
      engineer.id
    );

    assert(rescheduleResult.isRescheduled === true, "Schedule marked as rescheduled");
    assert(rescheduleResult.startTime === "07:00 AM", "New start time is 07:00 AM");
    assert(rescheduleResult.rescheduleReason === "Feeder valve maintenance delayed opening", "Rescheduling reason recorded");

    // 7. Public & Citizen Views
    const publicSchedules = await listWaterSchedulesService({ wardId: ward5!.id });
    const publicItem = publicSchedules.find(s => s.id === created.id);
    assert(!!publicItem, "Public schedule query returns the schedule");
    assert(publicItem?.dispatch.statusLabel === "Awaiting field confirmation", "Public sees dispatch as awaiting confirmation");

    // 8. Plumber Dispatches list
    const plumberDispatches = await listPlumberDispatchesService(plumber.id, { wardId: ward5!.id });
    const targetDispatch = plumberDispatches.find(d => d.scheduleId === created.id);
    assert(!!targetDispatch, "Plumber successfully retrieved dispatch task");
    assert(targetDispatch?.dispatchStatus === "PENDING", "Dispatch status is PENDING for Plumber");

    // 9. Plumber Confirms Dispatch Started
    const startedDispatch = await startPlumberDispatchService(
      targetDispatch!.id,
      plumber.id,
      { remarks: "Line valve opened at 07:05 AM" }
    );
    assert(startedDispatch.dispatchStatus === "DISPATCHED", "Plumber updated dispatch to DISPATCHED");
    assert(startedDispatch.statusLabel === "Dispatch started — confirmed by Plumber", "Public-safe dispatch label updated");
    assert(!!startedDispatch.startedAt, "Started timestamp recorded");

    // Verify Engineer/Citizen sees updated dispatch status
    const verifiedScheduleAfterStart = await getWaterScheduleByIdService(created.id);
    assert(verifiedScheduleAfterStart.dispatch.dispatchStatus === "DISPATCHED", "Schedule view reflects Plumber dispatch started");

    // 10. Plumber Confirms Dispatch Completed
    const completedDispatch = await completePlumberDispatchService(
      targetDispatch!.id,
      plumber.id,
      { remarks: "Distribution concluded normally" }
    );
    assert(completedDispatch.dispatchStatus === "COMPLETED", "Plumber updated dispatch to COMPLETED");
    assert(completedDispatch.statusLabel === "Dispatch completed — confirmed by Plumber", "Public-safe label updated to completed");
    assert(!!completedDispatch.completedAt, "Completion timestamp recorded");

    // 11. Schedule Status and Dispatch Status Independence
    // Dispatch is COMPLETED, but schedule status remains derived from planned time
    const finalSchedule = await getWaterScheduleByIdService(created.id);
    assert(finalSchedule.dispatch.dispatchStatus === "COMPLETED", "DispatchStatus is COMPLETED");
    console.log(`Schedule status: ${finalSchedule.status}, Dispatch status: ${finalSchedule.dispatch.dispatchStatus}`);

    // 12. Cancellation Workflow
    const ward6 = wards.find(w => w.wardNumber === 6) || wards[5];
    const sched2 = await createWaterScheduleService({
      wardId: ward6!.id,
      scheduledDate: "2026-10-26",
      startTime: "05:00 AM",
      endTime: "06:00 AM",
      plumberId: plumber.id,
      repeatDays: 1,
    }, engineer.id);

    const cancelled = await cancelWaterScheduleService(sched2.id, { reason: "Substation power interruption" }, engineer.id);
    assert(cancelled.status === "CANCELLED", "Schedule status marked as CANCELLED");
    assert(cancelled.dispatch.dispatchStatus === "CANCELLED", "Dispatch status marked as CANCELLED");

    // Cancelled schedule cannot be started by Plumber
    try {
      await startPlumberDispatchService(cancelled.dispatch.id!, plumber.id, {});
      assert(false, "Cancelled schedule dispatch should be rejected");
    } catch (err: any) {
      assert(err.statusCode === 400, "Plumber cannot dispatch a cancelled schedule (rejected with 400)");
    }

  } catch (error) {
    console.error("Test execution error:", error);
    failed++;
  } finally {
    console.log(`\n=== TEST RESULTS: ${passed} PASSED, ${failed} FAILED ===\n`);
    await prisma.$disconnect();
    process.exit(failed > 0 ? 1 : 0);
  }
}

runTestSuite();
