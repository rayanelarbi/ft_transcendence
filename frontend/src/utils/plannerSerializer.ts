
export type CopyMode = "exact" | "fresh";

export type PeerlyTask = {
    title: string;
    desc: string;
    status: boolean;
    position: number;
    column: "todo" | "progress" | "done" | "none";

    owner: string | null;
    createdAt: string;

    // Weekly Planner
    dayOfWeek?: number;
    startTime?: string;
    endTime?: string;
};

export type PeerlyPlannerFile = {
    format: "peerly-planner";
    version: 1;
    purpose: "backup" | "clone";
    copyMode: CopyMode | null;

    metadata: {
        title: string;
        type: string;
        author: string;
        description?: string;
        createdAt: string;
        exportedAt: string;
    };

    permissions: {
        private: boolean;
        authorizedToRead: string[];
        authorizedToModify: string[];
    };

    tasks: PeerlyTask[];
};

export type PlannerToExport = {
    title: string;
    type: string;
    owner: string;
    createdAt: string;
    private: boolean;

    authorizedToRead: {
        id: number;
        username: string;
    }[];

    authorizedToModify: {
        id: number;
        username: string;
    }[];

    fullTasks: PeerlyTask[];
};

// ------------------------------------
// HELPERS
// ------------------------------------

const DAYS = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday"
];

function downloadBlob(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = filename;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // Laisse le navigateur démarrer le téléchargement.
    window.setTimeout(() => {
        URL.revokeObjectURL(url);
    }, 1000);
}

function escapeCSV(value: string | number | boolean | null | undefined): string {
    const text = String(value ?? "");
    return `"${text.replace(/"/g, '""')}"`;
}

function getDayName(dayOfWeek?: number): string {
    if (
        dayOfWeek === undefined ||
        !Number.isInteger(dayOfWeek) ||
        dayOfWeek < 0 ||
        dayOfWeek > 6
    ) {
        return "";
    }

    return DAYS[dayOfWeek];
}

function formatTaskStatus(status: boolean): string {
    return status ? "Completed" : "Pending";
}

// ------------------------------------
// SERIALIZE PLANNER
// ------------------------------------

export function serializePlanner(
    list: PlannerToExport,
    purpose: "backup" | "clone",
    copyMode: CopyMode | null = null
): PeerlyPlannerFile {

    const isFresh =
        purpose === "clone" && copyMode === "fresh";

    return {
        format: "peerly-planner",
        version: 1,
        purpose,
        copyMode,

        metadata: {
            title: list.title,
            type: list.type,
            author: list.owner,
            createdAt: list.createdAt,
            exportedAt: new Date().toISOString()
        },

        permissions: {
            private: true,
            authorizedToRead: [],
            authorizedToModify: []
        },

        tasks: [...(list.fullTasks ?? [])]
            .sort((a, b) => a.position - b.position)
            .map((task, index) => ({
                title: task.title,
                desc: task.desc,

                status: isFresh ? false : task.status,

                position: index,

                column: isFresh
                    ? "todo"
                    : task.column,

                owner: isFresh ? null : task.owner,
                createdAt: task.createdAt,

                dayOfWeek: task.dayOfWeek,
                startTime: task.startTime,
                endTime: task.endTime
            }))
    };
}

// ------------------------------------
// JSON EXPORT
// ------------------------------------

export function downloadPlannerJSON(
    data: PeerlyPlannerFile,
    filename: string
) {
    const json = JSON.stringify(data, null, 4);

    const blob = new Blob(
        ["\uFEFF", json],
        { type: "application/json;charset=utf-8" }
    );

    downloadBlob(blob, filename);
}

// ------------------------------------
// TXT EXPORT
// ------------------------------------

export function downloadPlannerTXT(
    data: PeerlyPlannerFile,
    filename: string
) {
    const lines: string[] = [];

    lines.push(data.metadata.title);
    lines.push("=".repeat(data.metadata.title.length));
    lines.push("");

    lines.push(`Type: ${data.metadata.type}`);
    lines.push(`Author: ${data.metadata.author}`);
    lines.push(`Created: ${data.metadata.createdAt}`);
    lines.push("");

    lines.push("TASKS");
    lines.push("-----");
    lines.push("");

    const tasks = [...data.tasks].sort(
        (a, b) => a.position - b.position
    );

    tasks.forEach((task, index) => {
        lines.push(
            `${index + 1}. [${task.status ? "X" : " "}] ${task.title}`
        );

        if (task.desc) {
            lines.push(`   Description: ${task.desc}`);
        }

        lines.push(
            `   Status: ${formatTaskStatus(task.status)}`
        );

        lines.push(`   Column: ${task.column}`);

        if (task.owner) {
            lines.push(`   Owner: ${task.owner}`);
        }

        if (task.dayOfWeek !== undefined) {
            lines.push(`   Day: ${getDayName(task.dayOfWeek)}`);
        }

        if (task.startTime) {
            lines.push(
                `   Start: ${task.startTime}`
            );
        }

        if (task.endTime) {
            lines.push(
                `   End: ${task.endTime}`
            );
        }

        lines.push("");
        lines.push("----------------------------------------");
        lines.push("");
    });

    if (tasks.length === 0) {
        lines.push("No tasks available.");
    }

    const content = lines.join("\r\n");

    const blob = new Blob(
        ["\uFEFF", content],
        { type: "text/plain;charset=utf-8" }
    );

    downloadBlob(blob, filename);
}

// ------------------------------------
// CSV EXPORT
// ------------------------------------

export function downloadPlannerCSV(
    data: PeerlyPlannerFile,
    filename: string
) {
    const headers = [
        "Title",
        "Description",
        "Status",
        "Position",
        "Column",
        "Owner",
        "Created At",
        "Day",
        "Start Time",
        "End Time"
    ];

    const tasks = [...data.tasks].sort(
        (a, b) => a.position - b.position
    );

    const rows = tasks.map(task => [
        task.title,
        task.desc,
        formatTaskStatus(task.status),
        task.position,
        task.column,
        task.owner,
        task.createdAt,
        getDayName(task.dayOfWeek),
        task.startTime,
        task.endTime
    ]);

    const csvContent = [
        headers.map(escapeCSV).join(";"),

        ...rows.map(row =>
            row.map(escapeCSV).join(";")
        )
    ].join("\r\n");

    const blob = new Blob(
        ["\uFEFF", csvContent],
        { type: "text/csv;charset=utf-8" }
    );

    downloadBlob(blob, filename);
}

// ------------------------------------
// JSON IMPORT / VALIDATION
// ------------------------------------

export function parsePeerlyPlannerJSON(
    json: string
): PeerlyPlannerFile {

    let data: unknown;

    try {
        data = JSON.parse(json);
    } catch {
        throw new Error("Invalid JSON file.");
    }

    if (
        typeof data !== "object" ||
        data === null
    ) {
        throw new Error("Invalid Peerly planner file.");
    }

    const planner = data as PeerlyPlannerFile;

    if (
        planner.format !== "peerly-planner" ||
        planner.version !== 1 ||
        !["backup", "clone"].includes(planner.purpose)
    ) {
        throw new Error("Invalid Peerly planner file.");
    }

    if (
        !planner.metadata ||
        typeof planner.metadata.title !== "string" ||
        typeof planner.metadata.type !== "string" ||
        typeof planner.metadata.author !== "string" ||
        typeof planner.metadata.createdAt !== "string" ||
        typeof planner.metadata.exportedAt !== "string" ||
        !Array.isArray(planner.tasks)
    ) {
        throw new Error("Missing planner information.");
    }

    if (
        planner.purpose === "clone" &&
        !["exact", "fresh"].includes(planner.copyMode as string)
    ) {
        throw new Error("Invalid copy mode.");
    }

    if (
        planner.purpose === "backup" &&
        planner.copyMode !== null
    ) {
        throw new Error("Invalid backup configuration.");
    }

    const validColumns = [
        "todo",
        "progress",
        "done",
        "none"
    ];

    for (const task of planner.tasks) {

        if (
            typeof task.title !== "string" ||
            typeof task.desc !== "string" ||
            typeof task.status !== "boolean" ||
            typeof task.position !== "number" ||
            !Number.isFinite(task.position) ||
            !validColumns.includes(task.column) ||
            (task.owner !== null && typeof task.owner !== "string") ||
            typeof task.createdAt !== "string"
        ) {
            throw new Error("Invalid task information.");
        }

        if (
            task.dayOfWeek !== undefined &&
            (
                !Number.isInteger(task.dayOfWeek) ||
                task.dayOfWeek < 0 ||
                task.dayOfWeek > 6
            )
        ) {
            throw new Error("Invalid task day.");
        }

        if (
            task.startTime !== undefined &&
            typeof task.startTime !== "string"
        ) {
            throw new Error("Invalid task start time.");
        }

        if (
            task.endTime !== undefined &&
            typeof task.endTime !== "string"
        ) {
            throw new Error("Invalid task end time.");
        }
    }

    return planner;
}
