// A task of a planner list, as the planner page keeps it (the server's
// `description` is normalized to `desc` when the list is loaded)
export type TaskColumn = "todo" | "progress" | "done" | "none"

export type PlannerTask = {
  id: number
  plannerId: number
  title: string
  desc: string
  status: boolean
  position: number
  column: TaskColumn
  ownerId: number | null
  owner: string | null
  createdAt: string
  // The day of the task on a Weekly list (null: not planned yet)
  dueDate?: string | null
}
