// A reusable helper to group role_permissions into sub_modules with actions[]
import {
  RequestEmployee,
  RequestUserDetails,
} from '../types/employee-user-data.interface';
import { RequestUser } from '../types/request-user.interface';

interface EmployeePerson {
  id: number;
  first_name: string;
  middle_name?: string | null;
  last_name: string;
  suffix?: string | null;
}

interface EmployeePosition {
  id: number;
  name: string;
}

interface EmployeeDepartment {
  id: number;
  name: string;
}

interface Employee {
  id: number;
  position_id: number | null;
  division_id: number | null;
  company_id: number | null;
  employee_type: string;

  person: EmployeePerson;
  position?: EmployeePosition | null;
  department?: EmployeeDepartment | null;
}

interface UserDetails {
  id: number;
  username: string;
  email: string;
  avatar: string | null;
}

export function mapRolesToRequestUser(
  userRoles: Array<{
    id: string;
    role_name: string;
    user_permissions: Array<{
      action: string;
      role_permission: {
        sub_module_permission: {
          sub_module: {
            id: string;
            name: string;
          };
        };
      } | null;

      sub_module_permission: {
        sub_module: {
          id: string;
          name: string;
        };
      } | null;
    }>;
  }>,
): RequestUser['roles'] {
  return userRoles.map((ur) => {
    //group actions by sub_module id
    const subModuleMap = new Map<
      string,
      { id: string; name: string; actions: string[] }
    >();

    for (const up of ur.user_permissions) {
      // const subModule = up.role_permission.sub_module_permission.sub_module;
      const subModule =
        up.role_permission?.sub_module_permission?.sub_module ??
        up.sub_module_permission?.sub_module;

      if (!subModule) {
        continue;
      }

      const key = subModule.id;

      if (!subModuleMap.has(key)) {
        subModuleMap.set(key, {
          id: subModule.id,
          name: subModule.name,
          actions: [],
        });
      }

      subModuleMap.get(key)!.actions.push(up.action.toLowerCase().trim());
    }

    return {
      id: ur.id,
      name: ur.role_name,
      sub_modules: [...subModuleMap.values()],
    };
  });
}

export const mapEmployeeToRequestUser = (
  employee: Employee,
): RequestEmployee => ({
  id: String(employee.id),
  position_id: String(employee.position_id),
  division_id: String(employee.division_id),
  company_id: String(employee.company_id),
  employee_type: employee.employee_type as RequestEmployee['employee_type'],

  person: {
    id: String(employee.person.id),
    first_name: employee.person.first_name,
    middle_name: employee.person.middle_name,
    last_name: employee.person.last_name,
    suffix: employee.person.suffix,
  },

  position: employee.position
    ? {
        id: String(employee.position.id),
        name: employee.position.name,
      }
    : undefined,

  department: employee.department
    ? {
        id: String(employee.department.id),
        name: employee.department.name,
      }
    : undefined,
});

export const mapUserToRequestUser = (
  user: UserDetails,
): RequestUserDetails => ({
  id: String(user.id),
  username: user.username,
  email: user.email,
  avatar: user.avatar,
});
