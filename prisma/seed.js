const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

const ACADEMIC_YEAR = '2026-2027';

async function main() {
  console.log('🌱 Starting idempotent seed for School ERP database...');

  const salt = await bcrypt.genSalt(12);
  const [adminHash, teacherHash, parentHash, studentHash] = await Promise.all([
    bcrypt.hash('Admin@123', salt),
    bcrypt.hash('Teacher@123', salt),
    bcrypt.hash('Parent@123', salt),
    bcrypt.hash('Student@123', salt),
  ]);

  // 1. Admin User
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@akkhor.edu.in' },
    update: {},
    create: {
      email: 'admin@akkhor.edu.in',
      loginId: 'ADM001',
      passwordHash: adminHash,
      role: 'ADMIN',
      displayName: 'Dr. Rajesh Sharma',
      avatarUrl: '/assets/avatars/admin.svg',
    },
  });

  // 2. Classes & Sections
  const classDefs = [
    { name: '2', displayName: 'Class 2', sections: ['A', 'B'] },
    { name: '6', displayName: 'Class 6', sections: ['A', 'B'] },
    { name: '8', displayName: 'Class 8', sections: ['A', 'B'] },
    { name: '9', displayName: 'Class 9', sections: ['A'] },
    { name: '10', displayName: 'Class 10', sections: ['A', 'B'] },
  ];

  const sectionMap = {};
  const classMap = {};

  for (const c of classDefs) {
    const cls = await prisma.class.upsert({
      where: { name_academicYear: { name: c.name, academicYear: ACADEMIC_YEAR } },
      update: {},
      create: {
        name: c.name,
        displayName: c.displayName,
        academicYear: ACADEMIC_YEAR,
        capacity: 120,
      },
    });
    classMap[c.name] = cls;

    for (const secName of c.sections) {
      const sec = await prisma.section.upsert({
        where: { classId_name: { classId: cls.id, name: secName } },
        update: {},
        create: {
          name: secName,
          classId: cls.id,
          capacity: 40,
        },
      });
      sectionMap[`${c.name}-${secName}`] = sec;
    }
  }

  // 3. Teachers
  const teacherDefs = [
    {
      employeeCode: 'TCH01',
      email: 'jennyfar.lopez@akkhor.edu.in',
      firstName: 'Jennyfar',
      lastName: 'Lopez',
      gender: 'Female',
      subjectSpecialty: 'Mathematics',
      phone: '+91 99000 11223',
      qualification: 'M.Sc. Mathematics, B.Ed',
      joiningDate: new Date('2018-03-12'),
      homeroomKey: '6-B',
    },
    {
      employeeCode: 'TCH02',
      email: 'suresh.nair@akkhor.edu.in',
      firstName: 'Dr. Suresh',
      lastName: 'Nair',
      gender: 'Male',
      subjectSpecialty: 'Physics',
      phone: '+91 99000 22334',
      qualification: 'Ph.D Physics, B.Ed',
      joiningDate: new Date('2015-06-15'),
      homeroomKey: '10-A',
    },
    {
      employeeCode: 'TCH03',
      email: 'priyanka.sen@akkhor.edu.in',
      firstName: 'Priyanka',
      lastName: 'Sen',
      gender: 'Female',
      subjectSpecialty: 'English & Literature',
      phone: '+91 99000 33445',
      qualification: 'M.A. English, B.Ed',
      joiningDate: new Date('2020-08-01'),
      homeroomKey: '8-A',
    },
  ];

  const teacherMap = {};
  for (const t of teacherDefs) {
    const user = await prisma.user.upsert({
      where: { email: t.email },
      update: {},
      create: {
        email: t.email,
        loginId: t.employeeCode,
        passwordHash: teacherHash,
        role: 'TEACHER',
        displayName: `${t.firstName} ${t.lastName}`.trim(),
        avatarUrl: '/assets/avatars/teacher.svg',
      },
    });

    const teacher = await prisma.teacher.upsert({
      where: { employeeCode: t.employeeCode },
      update: {},
      create: {
        userId: user.id,
        employeeCode: t.employeeCode,
        firstName: t.firstName,
        lastName: t.lastName,
        gender: t.gender,
        phone: t.phone,
        subjectSpecialty: t.subjectSpecialty,
        qualification: t.qualification,
        joiningDate: t.joiningDate,
        avatarUrl: '/assets/avatars/teacher.svg',
      },
    });
    teacherMap[t.employeeCode] = teacher;

    if (t.homeroomKey && sectionMap[t.homeroomKey]) {
      await prisma.section.update({
        where: { id: sectionMap[t.homeroomKey].id },
        data: { homeroomTeacherId: teacher.id },
      });
    }
  }

  // 4. Subjects
  const subjectDefs = [
    { code: 'ENG', name: 'English', department: 'Languages', maxMarks: 100, teacher: 'TCH03' },
    { code: 'MATH', name: 'Mathematics', department: 'Sciences', maxMarks: 100, teacher: 'TCH01' },
    { code: 'SCI', name: 'Science', department: 'Sciences', maxMarks: 100, teacher: 'TCH02' },
    { code: 'EVS', name: 'Environmental Studies', department: 'General', maxMarks: 100, teacher: 'TCH02' },
    { code: 'HIN', name: 'Hindi', department: 'Languages', maxMarks: 100, teacher: 'TCH03' },
    { code: 'SST', name: 'Social Studies', department: 'Humanities', maxMarks: 100, teacher: 'TCH03' },
    { code: 'CS', name: 'Computer Lab', department: 'Technology', maxMarks: 100, teacher: 'TCH01' },
    { code: 'GKA', name: 'General Knowledge & Art', department: 'Co-Curricular', maxMarks: 50, teacher: null },
  ];

  const subjectMap = {};
  for (const s of subjectDefs) {
    const subj = await prisma.subject.upsert({
      where: { code: s.code },
      update: {},
      create: {
        code: s.code,
        name: s.name,
        department: s.department,
        maxMarks: s.maxMarks,
        teacherId: s.teacher ? teacherMap[s.teacher]?.id : null,
      },
    });
    subjectMap[s.code] = subj;
  }

  // 5. Parent User (Kazi Fahim - parent of Richi Hassan & Mark Willy)
  const parentUser = await prisma.user.upsert({
    where: { email: 'kazifahim93@gmail.com' },
    update: {},
    create: {
      email: 'kazifahim93@gmail.com',
      loginId: 'PAR901',
      passwordHash: parentHash,
      role: 'PARENT',
      displayName: 'Kazi Fahim',
      avatarUrl: '/assets/avatars/parent.svg',
    },
  });

  const parentProfile = await prisma.parent.upsert({
    where: { parentCode: 'PAR901' },
    update: {},
    create: {
      userId: parentUser.id,
      parentCode: 'PAR901',
      firstName: 'Kazi',
      lastName: 'Fahim',
      phone: '+91 98765 43210',
      occupation: 'Software Architect',
      address: 'Indiranagar, Bengaluru',
    },
  });

  // 6. Students (matching frontend mockStudentsList & parentChildrenMock)
  const studentDefs = [
    {
      admissionId: '1250',
      rollNumber: '2901',
      firstName: 'Richi',
      lastName: 'Hassan',
      gender: 'Female',
      bloodGroup: 'B+',
      admissionDate: new Date('2016-04-05'),
      email: 'richi.hassan@akkhor.edu.in',
      avatarUrl: '/assets/avatars/girl_student.svg',
      parentId: parentProfile.id,
      parentName: 'Kazi Fahim',
      parentPhone: '+91 98765 43210',
      parentEmail: 'kazifahim93@gmail.com',
      sectionKey: '2-A',
      createLogin: true,
    },
    {
      admissionId: '1259',
      rollNumber: '2959',
      firstName: 'Mark',
      lastName: 'Willy',
      gender: 'Male',
      bloodGroup: 'O+',
      admissionDate: new Date('2016-04-15'),
      email: 'mark.willy@akkhor.edu.in',
      avatarUrl: '/assets/avatars/boy_student.svg',
      parentId: parentProfile.id,
      parentName: 'Kazi Fahim',
      parentPhone: '+91 98765 43210',
      parentEmail: 'kazifahim93@gmail.com',
      sectionKey: '6-B',
      createLogin: false,
    },
    {
      admissionId: 'ADM-2026-0003',
      rollNumber: '101',
      firstName: 'Aarav',
      lastName: 'Sharma',
      gender: 'Male',
      bloodGroup: 'A+',
      admissionDate: new Date('2021-04-01'),
      email: 'aarav.sharma@akkhor.edu.in',
      avatarUrl: '/assets/avatars/boy_student.svg',
      parentId: null,
      parentName: 'Sanjay Sharma',
      parentPhone: '+91 98111 22334',
      parentEmail: 'sanjay.sharma@example.com',
      sectionKey: '10-A',
    },
    {
      admissionId: 'ADM-2026-0004',
      rollNumber: '102',
      firstName: 'Ananya',
      lastName: 'Verma',
      gender: 'Female',
      bloodGroup: 'AB+',
      admissionDate: new Date('2021-04-01'),
      email: 'ananya.verma@akkhor.edu.in',
      avatarUrl: '/assets/avatars/girl_student.svg',
      parentId: null,
      parentName: 'Vikram Verma',
      parentPhone: '+91 98222 33445',
      parentEmail: 'vikram.verma@example.com',
      sectionKey: '10-A',
    },
    {
      admissionId: 'ADM-2026-0005',
      rollNumber: '204',
      firstName: 'Rohan',
      lastName: 'Patel',
      gender: 'Male',
      bloodGroup: 'O-',
      admissionDate: new Date('2022-04-02'),
      email: 'rohan.patel@akkhor.edu.in',
      avatarUrl: '/assets/avatars/boy_student.svg',
      parentId: null,
      parentName: 'Bhavin Patel',
      parentPhone: '+91 98333 44556',
      parentEmail: 'bhavin.patel@example.com',
      sectionKey: '8-B',
    },
    {
      admissionId: 'ADM-2026-0006',
      rollNumber: '308',
      firstName: 'Pooja',
      lastName: 'Reddy',
      gender: 'Female',
      bloodGroup: 'B-',
      admissionDate: new Date('2022-04-05'),
      email: 'pooja.reddy@akkhor.edu.in',
      avatarUrl: '/assets/avatars/girl_student.svg',
      parentId: null,
      parentName: 'Naveen Reddy',
      parentPhone: '+91 98444 55667',
      parentEmail: 'naveen.reddy@example.com',
      sectionKey: '9-A',
    },
    {
      admissionId: 'ADM-2026-0007',
      rollNumber: '103',
      firstName: 'Dhruv',
      lastName: 'Kapoor',
      gender: 'Male',
      bloodGroup: 'A+',
      admissionDate: new Date('2023-04-10'),
      email: 'dhruv.kapoor@akkhor.edu.in',
      avatarUrl: '/assets/avatars/boy_student.svg',
      parentId: null,
      parentName: 'Rakesh Kapoor',
      parentPhone: '+91 98555 66778',
      parentEmail: 'rakesh.kapoor@example.com',
      sectionKey: '6-B',
    },
    {
      admissionId: 'ADM-2026-0008',
      rollNumber: '104',
      firstName: 'Isha',
      lastName: 'Nair',
      gender: 'Female',
      bloodGroup: 'O+',
      admissionDate: new Date('2023-04-12'),
      email: 'isha.nair@akkhor.edu.in',
      avatarUrl: '/assets/avatars/girl_student.svg',
      parentId: null,
      parentName: 'Mohan Nair',
      parentPhone: '+91 98666 77889',
      parentEmail: 'mohan.nair@example.com',
      sectionKey: '6-B',
    },
  ];

  const studentMap = {};
  for (const s of studentDefs) {
    let studentUserId = null;
    if (s.createLogin) {
      const stuUser = await prisma.user.upsert({
        where: { email: s.email },
        update: {},
        create: {
          email: s.email,
          loginId: s.admissionId,
          passwordHash: studentHash,
          role: 'STUDENT',
          displayName: `${s.firstName} ${s.lastName}`,
          avatarUrl: s.avatarUrl,
        },
      });
      studentUserId = stuUser.id;
    }

    const stu = await prisma.student.upsert({
      where: { admissionId: s.admissionId },
      update: {},
      create: {
        userId: studentUserId,
        parentId: s.parentId,
        admissionId: s.admissionId,
        rollNumber: s.rollNumber,
        firstName: s.firstName,
        lastName: s.lastName,
        gender: s.gender,
        bloodGroup: s.bloodGroup,
        admissionDate: s.admissionDate,
        email: s.email,
        avatarUrl: s.avatarUrl,
        parentName: s.parentName,
        parentPhone: s.parentPhone,
        parentEmail: s.parentEmail,
        sectionId: sectionMap[s.sectionKey].id,
      },
    });
    studentMap[s.admissionId] = stu;
  }

  // 7. Sample Attendance (today)
  const now = new Date();
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const attendanceSeed = [
    { adm: '1250', status: 'PRESENT', remarks: 'Regular' },
    { adm: '1259', status: 'PRESENT', remarks: 'Regular' },
    { adm: 'ADM-2026-0003', status: 'PRESENT', remarks: 'Regular' },
    { adm: 'ADM-2026-0004', status: 'PRESENT', remarks: 'Regular' },
    { adm: 'ADM-2026-0005', status: 'LATE', remarks: 'Traffic delay' },
    { adm: 'ADM-2026-0006', status: 'PRESENT', remarks: 'Regular' },
    { adm: 'ADM-2026-0007', status: 'ABSENT', remarks: 'Medical Leave' },
    { adm: 'ADM-2026-0008', status: 'LEAVE', remarks: 'Family Event' },
  ];

  for (const a of attendanceSeed) {
    await prisma.attendance.upsert({
      where: { studentId_date: { studentId: studentMap[a.adm].id, date: todayUtc } },
      update: {},
      create: {
        studentId: studentMap[a.adm].id,
        date: todayUtc,
        status: a.status,
        remarks: a.remarks,
        markedById: teacherMap['TCH01'].userId,
      },
    });
  }

  // 8. Fee Invoices & Payments (matching frontend mockExpensesTable)
  const invoiceDefs = [
    { invoiceNumber: '# 3055', adm: '1250', feeType: 'Tuition Fee - Term 1', totalAmount: 1500, paidAmount: 0, status: 'DUE', dueDate: new Date('2026-06-20'), paidAt: null },
    { invoiceNumber: '# 3056', adm: '1250', feeType: 'Exam Fee', totalAmount: 500, paidAmount: 500, status: 'PAID', dueDate: new Date('2026-06-20'), paidAt: new Date('2026-05-15'), receipt: 'RCPT-2026-00001', method: 'UPI' },
    { invoiceNumber: '# 3057', adm: '1259', feeType: 'Library Fee', totalAmount: 900, paidAmount: 900, status: 'PAID', dueDate: new Date('2026-06-20'), paidAt: new Date('2026-04-12'), receipt: 'RCPT-2026-00002', method: 'CARD' },
    { invoiceNumber: '# 3058', adm: '1250', feeType: 'Class Test Fee', totalAmount: 300, paidAmount: 0, status: 'DUE', dueDate: new Date('2026-06-20'), paidAt: null },
    { invoiceNumber: '# 3059', adm: '1259', feeType: 'Exam Fee', totalAmount: 500, paidAmount: 500, status: 'PAID', dueDate: new Date('2026-06-20'), paidAt: new Date('2026-03-18'), receipt: 'RCPT-2026-00003', method: 'UPI' },
    { invoiceNumber: '# 3060', adm: '1259', feeType: 'Annual Sports & Activity Fee', totalAmount: 1200, paidAmount: 1200, status: 'PAID', dueDate: new Date('2026-06-15'), paidAt: new Date('2026-02-10'), receipt: 'RCPT-2026-00004', method: 'BANK_TRANSFER' },
    { invoiceNumber: '# 3061', adm: 'ADM-2026-0005', feeType: 'Tuition Fee - Term 1', totalAmount: 4500, paidAmount: 0, status: 'DUE', dueDate: new Date('2026-06-25'), paidAt: null },
    { invoiceNumber: '# 3062', adm: 'ADM-2026-0003', feeType: 'Annual Tuition Package', totalAmount: 18000, paidAmount: 18000, status: 'PAID', dueDate: new Date('2026-04-10'), paidAt: new Date('2026-04-05'), receipt: 'RCPT-2026-00005', method: 'BANK_TRANSFER' },
  ];

  for (const inv of invoiceDefs) {
    const invoice = await prisma.feeInvoice.upsert({
      where: { invoiceNumber: inv.invoiceNumber },
      update: {},
      create: {
        invoiceNumber: inv.invoiceNumber,
        studentId: studentMap[inv.adm].id,
        feeType: inv.feeType,
        totalAmount: inv.totalAmount,
        paidAmount: inv.paidAmount,
        dueDate: inv.dueDate,
        status: inv.status,
        paidAt: inv.paidAt,
        paymentMethod: inv.method || null,
        academicYear: ACADEMIC_YEAR,
      },
    });

    if (inv.status === 'PAID' && inv.receipt) {
      await prisma.feePayment.upsert({
        where: { receiptNumber: inv.receipt },
        update: {},
        create: {
          receiptNumber: inv.receipt,
          invoiceId: invoice.id,
          studentId: studentMap[inv.adm].id,
          amount: inv.paidAmount,
          paymentMethod: inv.method,
          transactionRef: `SEED-${inv.receipt}`,
          paidAt: inv.paidAt,
          recordedById: adminUser.id,
        },
      });
    }
  }

  // 9. School Institutional Expenses (for Admin dashboard chart)
  const existingExpenses = await prisma.schoolExpense.count();
  if (existingExpenses === 0) {
    await prisma.schoolExpense.createMany({
      data: [
        { category: 'Salaries', title: 'January Staff Payroll', amount: 310000, expenseDate: new Date('2026-01-31'), recordedById: adminUser.id },
        { category: 'Utilities', title: 'February Electricity & Internet', amount: 290000, expenseDate: new Date('2026-02-28'), recordedById: adminUser.id },
        { category: 'Maintenance', title: 'March Campus Repairs', amount: 410000, expenseDate: new Date('2026-03-31'), recordedById: adminUser.id },
        { category: 'Lab Equipment', title: 'April Science Lab Upgrade', amount: 450000, expenseDate: new Date('2026-04-30'), recordedById: adminUser.id },
        { category: 'Salaries', title: 'May Staff Payroll', amount: 380000, expenseDate: new Date('2026-05-31'), recordedById: adminUser.id },
        { category: 'Events', title: 'June Annual Sports Day Setup', amount: 340000, expenseDate: new Date('2026-06-30'), recordedById: adminUser.id },
      ],
    });
  }

  // 10. Exams & Report Card Marks (matching frontend ExamsPage)
  const existingExams = await prisma.exam.count();
  if (existingExams === 0) {
    const midTerm = await prisma.exam.create({
      data: {
        name: 'Term 1 Mid-Term Examination',
        examType: 'MID_TERM',
        academicYear: ACADEMIC_YEAR,
        startDate: new Date('2026-08-10'),
        endDate: new Date('2026-08-20'),
        participatingLabel: 'All Classes (1-10)',
        status: 'COMPLETED',
        resultStatus: 'PUBLISHED',
        publishedAt: new Date('2026-08-28'),
      },
    });

    await prisma.exam.createMany({
      data: [
        {
          name: 'Unit Test 2 Assessment',
          examType: 'UNIT_TEST',
          academicYear: ACADEMIC_YEAR,
          startDate: new Date('2026-09-15'),
          endDate: new Date('2026-09-22'),
          participatingLabel: 'Classes 6 to 10',
          status: 'COMPLETED',
          resultStatus: 'PUBLISHED',
          publishedAt: new Date('2026-09-30'),
        },
        {
          name: 'Annual Pre-Board Examination',
          examType: 'PRE_BOARD',
          academicYear: ACADEMIC_YEAR,
          startDate: new Date('2026-12-05'),
          endDate: new Date('2026-12-18'),
          participatingLabel: 'Class 10',
          status: 'UPCOMING',
          resultStatus: 'DRAFT',
        },
        {
          name: 'Final Annual Assessment 2026',
          examType: 'ANNUAL',
          academicYear: ACADEMIC_YEAR,
          startDate: new Date('2027-02-10'),
          endDate: new Date('2027-02-28'),
          participatingLabel: 'All Classes (1-10)',
          status: 'UPCOMING',
          resultStatus: 'DRAFT',
        },
      ],
    });

    // Seed Richi Hassan's report card marks for Term 1 Mid-Term
    const richiMarks = [
      { code: 'ENG', maxMarks: 100, marks: 92, grade: 'A+' },
      { code: 'MATH', maxMarks: 100, marks: 96, grade: 'A+' },
      { code: 'EVS', maxMarks: 100, marks: 89, grade: 'A' },
      { code: 'HIN', maxMarks: 100, marks: 90, grade: 'A+' },
      { code: 'GKA', maxMarks: 50, marks: 48, grade: 'A+' },
    ];

    for (const m of richiMarks) {
      await prisma.examMark.upsert({
        where: {
          examId_studentId_subjectId: {
            examId: midTerm.id,
            studentId: studentMap['1250'].id,
            subjectId: subjectMap[m.code].id,
          },
        },
        update: {},
        create: {
          examId: midTerm.id,
          studentId: studentMap['1250'].id,
          subjectId: subjectMap[m.code].id,
          maxMarks: m.maxMarks,
          marksObtained: m.marks,
          grade: m.grade,
          isPublished: true,
          enteredById: teacherMap['TCH01'].userId,
        },
      });
    }
  }

  // 11. Timetable Routine for Class 6-B (matching frontend mockClassRoutine)
  const class6B = sectionMap['6-B'];
  const existingSlots = await prisma.routineSlot.count({ where: { sectionId: class6B.id } });
  if (existingSlots === 0) {
    const periodTimes = {
      1: ['08:30', '09:20'],
      2: ['09:20', '10:10'],
      3: ['10:10', '11:00'],
      4: ['11:00', '11:30'],
      5: ['11:30', '12:20'],
      6: ['12:20', '13:10'],
    };

    const routineDefs = [
      { day: 'MONDAY', periods: [{ p: 1, s: 'MATH', t: 'TCH01' }, { p: 2, s: 'ENG', t: 'TCH03' }, { p: 3, s: 'SCI', t: 'TCH02' }, { p: 4, break: true, label: 'Lunch Break' }, { p: 5, s: 'SST' }, { p: 6, s: 'CS' }] },
      { day: 'TUESDAY', periods: [{ p: 1, s: 'SCI', t: 'TCH02' }, { p: 2, s: 'MATH', t: 'TCH01' }, { p: 3, label: 'Physical Ed (Mr. Rawat)' }, { p: 4, break: true, label: 'Lunch Break' }, { p: 5, s: 'HIN' }, { p: 6, label: 'Art & Craft' }] },
      { day: 'WEDNESDAY', periods: [{ p: 1, s: 'ENG', t: 'TCH03' }, { p: 2, s: 'SST' }, { p: 3, s: 'MATH', t: 'TCH01' }, { p: 4, break: true, label: 'Lunch Break' }, { p: 5, label: 'Physics Lab' }, { p: 6, label: 'Library Session' }] },
      { day: 'THURSDAY', periods: [{ p: 1, s: 'MATH', t: 'TCH01' }, { p: 2, s: 'SCI', t: 'TCH02' }, { p: 3, s: 'ENG', t: 'TCH03' }, { p: 4, break: true, label: 'Lunch Break' }, { p: 5, label: 'Music / Drama' }, { p: 6, label: 'Remedial Class' }] },
      { day: 'FRIDAY', periods: [{ p: 1, s: 'SCI', t: 'TCH02' }, { p: 2, s: 'SST' }, { p: 3, s: 'CS' }, { p: 4, break: true, label: 'Lunch Break' }, { p: 5, label: 'Club Activity' }, { p: 6, label: 'Weekly Quiz' }] },
    ];

    for (const dayEntry of routineDefs) {
      for (const item of dayEntry.periods) {
        const [startTime, endTime] = periodTimes[item.p];
        await prisma.routineSlot.create({
          data: {
            sectionId: class6B.id,
            dayOfWeek: dayEntry.day,
            periodNumber: item.p,
            startTime,
            endTime,
            isBreak: Boolean(item.break),
            label: item.label || (item.s ? subjectMap[item.s]?.name : 'Period'),
            subjectId: item.s ? subjectMap[item.s]?.id : null,
            teacherId: item.t ? teacherMap[item.t]?.id : null,
            room: item.break ? null : 'Room 6B',
          },
        });
      }
    }
  }

  // 12. Notices (matching frontend mockNotices)
  const existingNotices = await prisma.notice.count();
  if (existingNotices === 0) {
    await prisma.notice.createMany({
      data: [
        {
          title: 'Final Term Examination Schedule Released',
          content: 'All parents and students are requested to review the final term timetable and collect hall tickets from the class teacher.',
          priority: 'URGENT',
          audience: 'ALL',
          authorId: teacherMap['TCH01'].userId,
          authorName: 'Jennyfar Lopez',
          tagColor: '#ff4d4f',
          isPinned: true,
          publishedAt: new Date(Date.now() - 5 * 60 * 1000),
        },
        {
          title: 'Parent-Teacher Meeting (PTM) for Grades 1 to 8',
          content: 'Timings will be 9:30 AM to 1:30 PM this Saturday in the main auditorium and respective classrooms.',
          priority: 'NORMAL',
          audience: 'PARENTS_STUDENTS',
          authorId: adminUser.id,
          authorName: 'Principal Office',
          tagColor: '#1677ff',
          publishedAt: new Date(Date.now() - 10 * 60 * 1000),
        },
        {
          title: 'Annual Sports Day Registrations Open',
          content: 'Students can submit their nominations for track and field events to the physical education department.',
          priority: 'INFO',
          audience: 'ALL',
          authorId: adminUser.id,
          authorName: 'Sports Department',
          tagColor: '#52c41a',
          publishedAt: new Date(Date.now() - 50 * 60 * 1000),
        },
        {
          title: 'Summer Vacation Circular & Holiday Homework Guide',
          content: 'Summer vacation commences from May 25th. Detailed holiday assignments are available in the academic portal.',
          priority: 'HOLIDAY',
          audience: 'ALL',
          authorId: adminUser.id,
          authorName: 'Principal Office',
          tagColor: '#faad14',
          publishedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        },
      ],
    });
  }

  console.log('✅ Seed completed successfully!');
  console.log('\n📋 Demo Login Credentials:');
  console.log('   Admin   -> email: admin@akkhor.edu.in          | id: ADM001 | pass: Admin@123');
  console.log('   Teacher -> email: jennyfar.lopez@akkhor.edu.in | id: TCH01  | pass: Teacher@123');
  console.log('   Parent  -> email: kazifahim93@gmail.com        | id: PAR901 | pass: Parent@123');
  console.log('   Student -> email: richi.hassan@akkhor.edu.in   | id: 1250   | pass: Student@123\n');
}

main()
  .catch((err) => {
    console.error('❌ Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
