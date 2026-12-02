import {
  RequestEmployee,
  RequestUserDetails,
} from './employee-user-data.interface';

export interface RequestUser {
  id: string;
  email: string;
  department_id: string;
  security_clearance_level: number;
  employee_id: string;

  employee: RequestEmployee;
  user: RequestUserDetails;

  roles: {
    id: string;
    name: string;
    sub_modules: {
      id: string;
      name: string;
      actions: string[];
    }[];
  }[];
}
