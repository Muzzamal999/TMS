'use client';

import { BulkImport } from '@/components/BulkImport';
import { registerStudents } from '@/app/actions/users';

const TEMPLATE = [
  { full_name: 'Ayesha Khan', roll_no: 'BSCS-21-001', email: 'ayesha.khan@example.edu.pk' },
  { full_name: 'Muhammad Ali', roll_no: 'BSCS-21-002', email: '' },
];

export function RegisterStudents({ departmentId, departmentName }: { departmentId: string; departmentName: string }) {
  return (
    <BulkImport
      title="Bulk register students"
      help={<>Columns: <code>full_name</code>, <code>roll_no</code>, <code>email</code> (optional). If email is empty, a login email is generated from the roll number. Each student gets a random default password and must change it after the first sign-in. After the import, download the Excel file with everyone&apos;s login details and share it with the students.</>}
      templateName="students-template.xlsx"
      template={TEMPLATE}
      required={['full_name']}
      chunkSize={25}
      action={(rows) => registerStudents(departmentId, rows)}
      credentialsFileName={`credentials-${departmentName.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.xlsx`}
    />
  );
}
