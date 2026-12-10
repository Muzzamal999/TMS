export type Role =
  | 'super_admin'
  | 'university_admin'
  | 'university_focal'
  | 'hod'
  | 'dept_focal'
  | 'teacher'
  | 'student';

export type Profile = {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  university_id: string | null;
  department_id: string | null;
  course_section_id: string | null;
  roll_no: string | null;
  must_change_password: boolean;
};

export const COGNITIVE_LEVELS = ['L1', 'L2', 'L3', 'L4', 'L5', 'L6'] as const;
export type CognitiveLevel = (typeof COGNITIVE_LEVELS)[number];
export const COGNITIVE_LEVEL_LABEL: Record<CognitiveLevel, string> = {
  L1: 'Remember',
  L2: 'Understand',
  L3: 'Apply',
  L4: 'Analyze',
  L5: 'Evaluate',
  L6: 'Create',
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
  university_admin: 'University admin',
  university_focal: 'University focal person',
  hod: 'Head of Department',
  dept_focal: 'Department focal person',
  teacher: 'Teacher',
  student: 'Student',
};

export const HOME_FOR: Record<Role, string> = {
  super_admin: '/admin',
  university_admin: '/university-admin',
  university_focal: '/university-focal',
  hod: '/hod',
  dept_focal: '/focal',
  teacher: '/teacher',
  student: '/student',
};
