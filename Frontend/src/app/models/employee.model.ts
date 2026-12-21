export interface Employee {
  id: number;
  name: string;
  email: string;
  position: string;
  department: string;
  /** Only sent by the API to Managers and Owners. */
  salary?: number;
}
