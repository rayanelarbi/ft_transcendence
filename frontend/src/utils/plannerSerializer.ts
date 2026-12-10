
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
    dueDate?: string | null;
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

// function getDayName(dueDate?: number): string {
//     if (
//         dueDate === undefined ||
//         !Number.isInteger(dueDate) ||
//         dueDate < 0 ||
//         dueDate > 6
//     ) {
//         return "";
//     }

//     return DAYS[dueDate];
// }
    function getDayName(dueDate?: string): string {
        if (!dueDate) return "";

        const datePart = dueDate.slice(0, 10);

        const date = new Date(`${datePart}T00:00:00Z`);

        if (Number.isNaN(date.getTime())) {
            return "";
        }

        const dayIndex = (date.getUTCDay() + 6) % 7;

        return DAYS[dayIndex];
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

                dueDate: task.dueDate,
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

// export function downloadPlannerTXT(
//     data: PeerlyPlannerFile,
//     filename: string
// ) {
//     const lines: string[] = [];

//     lines.push(data.metadata.title);
//     lines.push("=".repeat(data.metadata.title.length));
//     lines.push("");

//     lines.push(`Type: ${data.metadata.type}`);
//     lines.push(`Author: ${data.metadata.author}`);
//     lines.push(`Created: ${data.metadata.createdAt}`);
//     lines.push("");

//     lines.push("TASKS");
//     lines.push("-----");
//     lines.push("");

//     const tasks = [...data.tasks].sort(
//         (a, b) => a.position - b.position
//     );

//     tasks.forEach((task, index) => {
//         lines.push(
//             `${index + 1}. [${task.status ? "X" : " "}] ${task.title}`
//         );

//         if (task.desc) {
//             lines.push(`   Description: ${task.desc}`);
//         }

//         lines.push(
//             `   Status: ${formatTaskStatus(task.status)}`
//         );

//         lines.push(`   Column: ${task.column}`);

//         if (task.owner) {
//             lines.push(`   Owner: ${task.owner}`);
//         }

//         if (task.dueDate !== undefined) {
//             lines.push(`   Day: ${getDayName(task.dueDate)}`);
//         }

//         if (task.startTime) {
//             lines.push(
//                 `   Start: ${task.startTime}`
//             );
//         }

//         if (task.endTime) {
//             lines.push(
//                 `   End: ${task.endTime}`
//             );
//         }

//         lines.push("");
//         lines.push("----------------------------------------");
//         lines.push("");
//     });

//     if (tasks.length === 0) {
//         lines.push("No tasks available.");
//     }

//     const content = lines.join("\r\n");

//     const blob = new Blob(
//         ["\uFEFF", content],
//         { type: "text/plain;charset=utf-8" }
//     );

//     downloadBlob(blob, filename);
// }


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

        // Weekly Planner
        if (task.dueDate) {
            const dayName = getDayName(task.dueDate);

            lines.push(
                `   Date: ${task.dueDate}`
            );

            if (dayName) {
                lines.push(`   Day: ${dayName}`);
            }
        }

        if (task.startTime) {
            lines.push(`   Start: ${task.startTime}`);
        }

        if (task.endTime) {
            lines.push(`   End: ${task.endTime}`);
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
    // export function downloadPlannerCSV(
    //     data: PeerlyPlannerFile,
    //     filename: string
    // ) {
    //     const headers = [
    //         "Planner Title",
    //         "Planner Type",
    //         "Planner Author",
    //         "Planner Created At",
    //         "Title",
    //         "Description",
    //         "Status",
    //         "Position",
    //         "Column",
    //         "Owner",
    //         "Created At",
    //         "Day Of Week",
    //         "Start Time",
    //         "End Time"
    //     ];

    //     function escapeCSV(
    //         value: string | number | boolean | null | undefined
    //     ) {
    //         const text = String(value ?? "");
    //         return `"${text.replace(/"/g, '""')}"`;
    //     }

    //     const rows = data.tasks.map(task => [
    //         data.metadata.title,
    //         data.metadata.type,
    //         data.metadata.author,
    //         data.metadata.createdAt,
    //         task.title,
    //         task.desc,
    //         task.status ? "Completed" : "Pending",
    //         task.position,
    //         task.column,
    //         task.owner,
    //         task.createdAt,
    //         task.dueDate,
    //         task.startTime,
    //         task.endTime
    //     ]);

    //     const csvContent = [
    //         headers.map(escapeCSV).join(";"),
    //         ...rows.map(row =>
    //             row.map(escapeCSV).join(";")
    //         )
    //     ].join("\r\n");

    //     const blob = new Blob(
    //         ["\uFEFF", csvContent],
    //         { type: "text/csv;charset=utf-8" }
    //     );

    //     downloadBlob(blob, filename);
    // }


export function downloadPlannerCSV(
    data: PeerlyPlannerFile,
    filename: string
) {
    const headers = [
        "Planner Title",
        "Planner Type",
        "Planner Author",
        "Planner Created At",
        "Title",
        "Description",
        "Status",
        "Position",
        "Column",
        "Owner",
        "Created At",
        "Due Date",
        "Start Time",
        "End Time"
    ];

    function escapeCSV(
        value: string | number | boolean | null | undefined
    ) {
        const text = String(value ?? "");
        return `"${text.replace(/"/g, '""')}"`;
    }

    const tasks = [...data.tasks].sort(
        (a, b) => a.position - b.position
    );

    const rows = tasks.map(task => [
        data.metadata.title,
        data.metadata.type,
        data.metadata.author,
        data.metadata.createdAt,
        task.title,
        task.desc,
        task.status ? "Completed" : "Pending",
        task.position,
        task.column,
        task.owner,
        task.createdAt,
        task.dueDate,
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



function parseCSVRows(content: string): string[][] {
    const rows: string[][] = [];

    let row: string[] = [];
    let field = "";
    let insideQuotes = false;

    const input = content.replace(/^\uFEFF/, "");

    for (let i = 0; i < input.length; i++) {
        const char = input[i];

        if (char === '"') {
            if (insideQuotes && input[i + 1] === '"') {
                field += '"';
                i++;
            } else {
                insideQuotes = !insideQuotes;
            }
        } else if (char === ";" && !insideQuotes) {
            row.push(field);
            field = "";
        } else if (
            (char === "\n" || char === "\r") &&
            !insideQuotes
        ) {
            if (char === "\r" && input[i + 1] === "\n") {
                i++;
            }

            row.push(field);

            if (row.some(value => value.trim() !== "")) {
                rows.push(row);
            }

            row = [];
            field = "";
        } else {
            field += char;
        }
    }

    if (insideQuotes) {
        throw new Error("Invalid CSV: unclosed quotation mark.");
    }

    row.push(field);

    if (row.some(value => value.trim() !== "")) {
        rows.push(row);
    }

    return rows;
}

export function parsePeerlyPlannerCSV(
    csv: string,
    filename = "Imported Planner.csv"
): PeerlyPlannerFile {

    const rows = parseCSVRows(csv);

    if (rows.length < 1) {
        throw new Error("The CSV file is empty.");
    }

    const normalizeHeader = (value: string) =>
        value.trim().toLowerCase();

    const headers = rows[0].map(normalizeHeader);

    const getIndex = (name: string) =>
        headers.indexOf(name.toLowerCase());

    const requiredHeaders = [
        "title",
        "description",
        "status",
        "position",
        "column",
        "owner",
        "created at"
    ];

    for (const header of requiredHeaders) {
        if (getIndex(header) === -1) {
            throw new Error(
                `Missing CSV column: ${header}`
            );
        }
    }

    const getValue = (
        values: string[],
        name: string
    ) => {
        const index = getIndex(name);
        return index === -1 ? "" : (values[index] ?? "").trim();
    };

    const validColumns = [
        "todo",
        "progress",
        "done",
        "none"
    ];

    const tasks: PeerlyTask[] = rows.slice(1).map(
        (values, index) => {

            const title = getValue(values, "title");
            const desc = getValue(values, "description");
            const rawStatus = getValue(values, "status").toLowerCase();
            const rawPosition = getValue(values, "position");
            const rawColumn = getValue(values, "column").toLowerCase();
            const rawOwner = getValue(values, "owner");
            const createdAt = getValue(values, "created at");

            const statusValues: Record<string, boolean> = {
                completed: true,
                pending: false,
                true: true,
                false: false,
                yes: true,
                no: false,
                "1": true,
                "0": false
            };

            if (!title) {
                throw new Error(
                    `Task ${index + 1}: missing title.`
                );
            }

            if (!(rawStatus in statusValues)) {
                throw new Error(
                    `Task ${index + 1}: invalid status.`
                );
            }

            const position = Number(rawPosition);

            if (
                !Number.isInteger(position) ||
                position < 0
            ) {
                throw new Error(
                    `Task ${index + 1}: invalid position.`
                );
            }

            if (!validColumns.includes(rawColumn)) {
                throw new Error(
                    `Task ${index + 1}: invalid column.`
                );
            }

            if (!createdAt || Number.isNaN(Date.parse(createdAt))) {
                throw new Error(
                    `Task ${index + 1}: invalid creation date.`
                );
            }

            // const rawDay = getValue(values, "day of week");
            // const dueDate = rawDay === ""
            //     ? undefined
            //     : Number(rawDay);
            const rawDueDate =
                getValue(values, "due date") ||
                getValue(values, "day of week");

            const dueDate = rawDueDate || undefined;

            if (
                dueDate !== undefined &&
                Number.isNaN(Date.parse(dueDate))
            ) {
                throw new Error(
                    `Task ${index + 1}: invalid due date.`
                );
            }

            return {
                title,
                desc,
                status: statusValues[rawStatus],
                position,
                column: rawColumn as PeerlyTask["column"],
                owner: rawOwner || null,
                createdAt,
                dueDate,
                startTime: getValue(values, "start time") || undefined,
                endTime: getValue(values, "end time") || undefined
            };
        }
    );

    const titleIndex = getIndex("planner title");
    const typeIndex = getIndex("planner type");
    const authorIndex = getIndex("planner author");
    const createdIndex = getIndex("planner created at");

    const firstDataRow = rows[1] ?? [];

    const metadataTitle = titleIndex !== -1
        ? (firstDataRow[titleIndex] || "").trim()
        : "";

    const metadataType = typeIndex !== -1
        ? (firstDataRow[typeIndex] || "").trim()
        : "";

    const metadataAuthor = authorIndex !== -1
        ? (firstDataRow[authorIndex] || "").trim()
        : "";

    const metadataCreated = createdIndex !== -1
        ? (firstDataRow[createdIndex] || "").trim()
        : "";

    const filenameTitle = filename
        .replace(/\.csv$/i, "")
        .replace(/_backup$/i, "")
        .replace(/_/g, " ");

    const inferredType = tasks.some(task =>
        task.dueDate !== undefined ||
        task.startTime ||
        task.endTime
    )
        ? "Weekly"
        : tasks.some(task => task.column !== "none")
            ? "Kanban"
            : "To-Do";

    return {
        format: "peerly-planner",
        version: 1,
        purpose: "backup",
        copyMode: null,

        metadata: {
            title: metadataTitle || filenameTitle,
            type: metadataType || inferredType,
            author: metadataAuthor || "Unknown",
            createdAt: metadataCreated || tasks[0]?.createdAt || new Date().toISOString(),
            exportedAt: new Date().toISOString()
        },

        permissions: {
            private: true,
            authorizedToRead: [],
            authorizedToModify: []
        },

        tasks
    };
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

        if (task.dueDate !== undefined &&(
            typeof task.dueDate !== "string" ||
            Number.isNaN(Date.parse(task.dueDate))
        ))
        {throw new Error("Invalid task due date.");}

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
