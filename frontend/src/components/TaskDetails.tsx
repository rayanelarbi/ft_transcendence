
import { X, CalendarDays, UserRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { PlannerTask } from "../types/planner";

type AuthorizedUser = {
    id: number;
    username: string;
};

type Task = PlannerTask;

type Props = {
    task: Task;
    authorizedUsers: AuthorizedUser[];
    canEdit: boolean;
    onClose: () => void;
    onChange: (task: Task) => void;
};

export default function TaskDetails({
    task,
    authorizedUsers,
    canEdit,
    onClose,
    onChange
}: Props) {

    const { t } = useTranslation();

    // Update local task state through Planner
    function updateField<K extends keyof Task>(
        field: K,
        value: Task[K]
    ) {
        onChange({
            ...task,
            [field]: value,
            ...(field === "column"
                ? { status: value === "done" }
                : {})
        });
    }

    // Get owner initials
    const ownerInitials = task.owner
        ? task.owner
            .split(" ")
            .map(part => part[0])
            .join("")
            .slice(0, 2)
            .toUpperCase()
        : "?";

    // Format creation date
    const formattedDate = task.createdAt
        ? new Date(task.createdAt).toLocaleDateString()
        : t("taskDetails.unknown");

    return (
        <div
            className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-4"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) {
                    // Do not close on outside click
                    // Use the X button to close and save
                }
            }}
        >

            <div className="bg-base-100 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6">

                {/* HEADER */}
                <div className="flex justify-between items-center mb-6">

                    <div>
                        <p className="text-2xl font-semibold text-gray-500">
                            {t("taskDetails.title")}
                        </p>
                        {!canEdit && (
                            <p className="text-sm text-gray-500 mb-4">
                                <span>{t("taskDetails.readOnly")}</span>
                            </p>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        className="btn btn-ghost btn-circle"
                        title={t("taskDetails.closeAndSave")}
                    >
                        <X size={22} />
                    </button>

                </div>


                {/* TITLE */}
                <div className="mb-6">

                    <label className="font-semibold text-sm">
                        {t("taskDetails.taskTitle")}
                    </label>

                    <input
                        type="text"
                        value={task.title}
                        readOnly={!canEdit}
                        onChange={(e) => updateField("title", e.target.value)}
                        className="input input-bordered w-full mt-2 text-xl font-bold"
                    />

                </div>

                {/* STATUS */}
                <div className="mb-6">

                    <label className="font-semibold text-sm">
                        {t("taskDetails.status")}
                    </label>

                    <select
                        className="select select-bordered w-full mt-2"
                        value={task.column}
                        disabled={!canEdit}
                        onChange={(e) => {
                            const newColumn = e.target.value as Task["column"];

                            onChange({
                                ...task,
                                column: newColumn,
                                status: newColumn === "done"
                            });
                        }}
                    >
                        <option value="todo">{t("taskDetails.todo")}</option>
                        <option value="progress">{t("taskDetails.progress")}</option>
                        <option value="done">{t("taskDetails.done")}</option>
                    </select>

                </div>


                {/* DESCRIPTION */}
                <div className="mb-6">

                    <label className="font-semibold text-sm">
                        {t("taskDetails.description")}
                    </label>

                    <textarea
                        value={task.desc ?? ""}
                        readOnly={!canEdit}
                        // onChange={(e) => updateField("desc", e.target.value)}
                        onChange={(e) => onChange({...task,desc: e.target.value})}
                        className="textarea textarea-bordered w-full mt-2 min-h-[130px] resize-y"
                        placeholder={t("taskDetails.descriptionPlaceholder")}
                    />

                    {/* <textarea
                        value={task.desc ?? ""}
                        onChange={(e) => onChange({
                            ...task,
                            desc: e.target.value
                        })}
                        placeholder={t("taskDetails.descriptionPlaceholder")}
                    /> */}

                </div>


                {/* OWNER */}
                <div className="mb-6">

                    <label className="font-semibold text-sm flex items-center gap-2">
                        <UserRound size={18} />
                        {t("taskDetails.owner")}
                    </label>

                    <div className="flex items-center gap-3 mt-3 mb-4">

                        <div className="w-11 h-11 rounded-full bg-blue-500 text-white flex items-center justify-center font-bold">
                            {ownerInitials}
                        </div>

                        <div className="flex flex-col">
                            <span className="font-semibold">
                                {task.owner || t("taskDetails.unassigned")}
                            </span>
                        </div>

                    </div>


                    <label className="text-sm text-gray-500">
                        {t("taskDetails.reassignTask")}
                    </label>

                    <select
                        className="select select-bordered w-full mt-2"
                        value={task.ownerId ?? ""}
                        disabled={!canEdit}
                        onChange={(e) => {

                            const selectedId = e.target.value === ""
                                ? null
                                : Number(e.target.value);

                            const selectedUser = authorizedUsers.find(
                                user => user.id === selectedId
                            );

                            onChange({
                                ...task,
                                ownerId: selectedUser?.id ?? null,
                                owner: selectedUser?.username ?? null
                            });

                        }}
                    >

                        <option value="">
                            {t("taskDetails.unassigned")}
                        </option>

                        {authorizedUsers.map(user => (
                            <option
                                key={user.id}
                                value={user.id}
                            >
                                {user.username}
                            </option>
                        ))}

                    </select>

                </div>


                {/* CREATION INFORMATION */}
                <div className="border-t border-gray-300/30 pt-5 mt-6">

                    <h3 className="font-semibold text-sm mb-4">
                        {t("taskDetails.information")}
                    </h3>

                    <div className="flex items-center justify-between gap-3">

                        <div className="flex items-center gap-2 text-gray-500">
                            <CalendarDays size={18} />
                            <span className="text-sm">
                                {t("taskDetails.createdOn")}
                            </span>
                        </div>

                        <span className="text-sm font-medium">
                            {formattedDate}
                        </span>

                    </div>

                </div>


                {/* FOOTER */}
                <div className="flex justify-end mt-8">

                    <button
                        type="button"
                        onClick={onClose}
                        className="btn btn-primary"
                    >
                        <X size={16} />
                        {t("taskDetails.closeAndSave")}
                    </button>

                </div>

            </div>

        </div>
    );
}
