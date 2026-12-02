import { EmployeeType } from '@prisma/client';

export interface RequestEmployee {
  id: string;
  //   employee_id: string;
  //   department_id: string;
  position_id: string;
  division_id: string;
  company_id: string;
  employee_type: EmployeeType | null;

  person: {
    id: string;
    first_name: string;
    middle_name?: string | null;
    last_name: string;
    suffix?: string | null;
  };

  position?: {
    id: string;
    name: string;
  };

  department?: {
    id: string;
    name: string;
  };
}

export interface RequestUserDetails {
  id: string;
  username: string;
  email: string;
  avatar?: string | null;
}
