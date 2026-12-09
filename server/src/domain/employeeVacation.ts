export type EmployeeVacation = {
  id: string;
  employeeId: string;
  startDate: string;
  endDate: string;
  notes: string | null;
  createdByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateEmployeeVacationInput = {
  employeeId: string;
  startDate: string;
  endDate: string;
  notes?: string | null;
  createdByUserId?: string | null;
};

export type UpdateEmployeeVacationInput = {
  startDate?: string;
  endDate?: string;
  notes?: string | null;
};

export type ListEmployeeVacationsFilter = {
  employeeId?: string;
  year?: number;
  limit?: number;
};

/** Port — paid vacation periods (tracking only; does not reduce payroll). */
export interface EmployeeVacationRepository {
  create(input: CreateEmployeeVacationInput): Promise<EmployeeVacation>;
  update(
    id: string,
    input: UpdateEmployeeVacationInput,
  ): Promise<EmployeeVacation | null>;
  findById(id: string): Promise<EmployeeVacation | null>;
  list(filter?: ListEmployeeVacationsFilter): Promise<EmployeeVacation[]>;
  delete(id: string): Promise<boolean>;
}
