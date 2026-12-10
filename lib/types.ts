export type Role = 'super_admin' | 'focal_person' | 'student';

export type Profile = {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  department_id: string | null;
  roll_no: string | null;
  must_change_password: boolean;
};

export type StudentSummary = {
  student_id: string;
  full_name: string;
  email: string;
  roll_no: string | null;
  department_id: string | null;
  department_name: string | null;
  university_id: string | null;
  university_name: string | null;
  created_at: string;
  attempts: number;
  mock_attempts: number;
  avg_score: number | null;
  best_mock: number | null;
  questions_answered: number;
  questions_correct: number;
  last_active: string | null;
};

export type DepartmentSummary = {
  department_id: string;
  department_name: string;
  code: string | null;
  program: string | null;
  university_id: string;
  university_name: string;
  students: number;
  active_students: number;
  attempts: number;
  avg_score: number | null;
  last_active: string | null;
};

export type SectionStat = {
  student_id: string;
  department_id: string | null;
  course_id: string;
  section_id: string;
  section_name: string;
  part: string;
  sort_order: number;
  difficulty: 'easy' | 'medium' | 'hard';
  answered: number;
  correct: number;
};

export const ROLE_LABEL: Record<Role, string> = {
  super_admin: 'Super admin',
  focal_person: 'Department focal person',
  student: 'Student',
};

export const HOME_FOR: Record<Role, string> = {
  super_admin: '/admin',
  focal_person: '/focal',
  student: '/student',
};
