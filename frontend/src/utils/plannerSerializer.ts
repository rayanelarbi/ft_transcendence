
export type CopyMode = "exact" | "fresh";

export type PeerlyTask = {
    title: string;
    desc: string;
    status: boolean;
    position: number;
    column: "todo" | "progress" | "done" | "none";

    owner: string | null;
    createdAt: string;

    // Prévu pour le Weekly Planner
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

    authorizedToRead: { id: number; username: string }[];
    authorizedToModify: { id: number; username: string }[];

    fullTasks: PeerlyTask[];
};


export function serializePlanner(
    list: PlannerToExport,
    purpose: "backup" | "clone",
    copyMode: CopyMode | null = null
): PeerlyPlannerFile {

    const isFresh = purpose === "clone" && copyMode === "fresh";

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

function downloadBlob(blob: Blob, filename: string) {

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = filename;

    document.body.appendChild(link);
    link.click();

    document.body.removeChild(link);

    // Laisser le navigateur commencer le téléchargement
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadPlannerJSON(
    data: PeerlyPlannerFile,
    filename: string
) {
    const json = JSON.stringify(data, null, 4);

    const blob = new Blob(
        [json],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = filename;

    document.body.appendChild(link);
    link.click();

    document.body.removeChild(link);

    URL.revokeObjectURL(url);
}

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

    data.tasks.forEach((task, index) => {

        lines.push(`${index + 1}. ${task.title}`);

        if (task.desc) {
            lines.push(`   Description: ${task.desc}`);
        }

        lines.push(
            `   Status: ${task.status ? "Completed" : "Pending"}`
        );

        lines.push(`   Column: ${task.column}`);

        if (task.owner) {
            lines.push(`   Owner: ${task.owner}`);
        }

        lines.push("");
    });

    const content = lines.join("\n");

    const blob = new Blob(
        ["\uFEFF", content],
        { type: "text/plain;charset=utf-8" }
    );

    downloadBlob(blob, filename);
}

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
        "Created At"
    ];

    function escapeCSV(value: string | number | boolean | null) {
        const text = String(value ?? "");
        return `"${text.replace(/"/g, '""')}"`;
    }

    const rows = data.tasks.map(task => [

        task.title,
        task.desc,
        task.status ? "Completed" : "Pending",
        task.position,
        task.column,
        task.owner,
        task.createdAt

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

// export function downloadPlannerPDF(
//     data: PeerlyPlannerFile,
//     filename: string
// ) {

//     const doc = new jsPDF();

//     // Titre
//     doc.setFontSize(22);
//     doc.setFont("helvetica", "bold");

//     doc.text(data.metadata.title, 14, 20);

//     // Informations
//     doc.setFontSize(10);
//     doc.setFont("helvetica", "normal");

//     doc.text(`Type: ${data.metadata.type}`, 14, 30);
//     doc.text(`Author: ${data.metadata.author}`, 14, 36);
//     doc.text(`Created: ${data.metadata.createdAt}`, 14, 42);

//     // Tableau des tâches
//     autoTable(doc, {

//         startY: 52,

//         head: [[
//             "#",
//             "Task",
//             "Description",
//             "Status",
//             "Column"
//         ]],

//         body: data.tasks.map((task, index) => [
//             index + 1,
//             task.title,
//             task.desc,
//             task.status ? "Completed" : "Pending",
//             task.column
//         ]),

//         styles: {
//             fontSize: 9,
//             cellPadding: 3,
//             overflow: "linebreak"
//         },

//         headStyles: {
//             fillColor: [50, 100, 180],
//             textColor: 255
//         },

//         alternateRowStyles: {
//             fillColor: [245, 245, 245]
//         }

//     });

//     // Numéros de page
//     const pageCount = doc.getNumberOfPages();

//     for (let i = 1; i <= pageCount; i++) {

//         doc.setPage(i);

//         doc.setFontSize(8);

//         doc.text(
//             `Peerly - Page ${i}/${pageCount}`,
//             14,
//             doc.internal.pageSize.height - 10
//         );
//     }

//     doc.save(filename);
// }


// export function downloadPlannerPDF(
//     data: PeerlyPlannerFile,
//     filename: string
// ) {
//     const isTodo = data.metadata.type === "To-Do";

//     // To-Do : portrait
//     // Kanban / Weekly / autres : paysage
//     const doc = new jsPDF({
//         orientation: isTodo ? "portrait" : "landscape",
//         unit: "mm",
//         format: "a4"
//     });

//     const pageWidth = doc.internal.pageSize.getWidth();
//     const pageHeight = doc.internal.pageSize.getHeight();

//     const tasks = [...data.tasks].sort(
//         (a, b) => a.position - b.position
//     );

//     const title = data.metadata.title;

//     // HEADER
//     doc.setFont("helvetica", "bold");
//     doc.setFontSize(20);
//     doc.setTextColor(30, 41, 59);

//     doc.text(title, 15, 20, {
//         maxWidth: pageWidth - 30
//     });

//     doc.setFont("helvetica", "normal");
//     doc.setFontSize(9);
//     doc.setTextColor(100, 116, 139);

//     doc.text(
//         `${data.metadata.author} | ${data.metadata.type} | ${new Date(data.metadata.exportedAt).toLocaleDateString("fr-FR")}`,
//         15,
//         28
//     );

//     doc.setDrawColor(203, 213, 225);
//     doc.line(15, 33, pageWidth - 15, 33);

//     // TO-DO CLASSIC
//     if (isTodo) {

//         let currentY = 43;

//         tasks.forEach((task) => {

//             const titleLines = doc.splitTextToSize(
//                 task.title,
//                 pageWidth - 55
//             );

//             const descLines = doc.splitTextToSize(
//                 task.desc || "",
//                 pageWidth - 55
//             );

//             const rowHeight =
//                 Math.max(12, titleLines.length * 5 + descLines.length * 4 + 8);

//             // Nouvelle page si nécessaire
//             if (currentY + rowHeight + 10 > pageHeight - 15) {
//                 doc.addPage();
//                 currentY = 20;
//             }

//             // Checkbox
//             doc.setDrawColor(71, 85, 105);
//             doc.rect(17, currentY - 3, 5, 5);

//             // Si terminée, coche
//             if (task.status) {
//                 doc.setDrawColor(22, 163, 74);
//                 doc.setLineWidth(0.7);
//                 doc.line(
//                     18,
//                     currentY - 0.5,
//                     19.5,
//                     currentY + 1
//                 );
//                 doc.line(
//                     19.5,
//                     currentY + 1,
//                     22,
//                     currentY - 3
//                 );
//                 doc.setLineWidth(0.2);
//             }

//             // Task title
//             doc.setFont("helvetica", "bold");
//             doc.setFontSize(11);
//             doc.setTextColor(30, 41, 59);

//             doc.text(titleLines, 29, currentY);

//             // Description
//             if (descLines.length > 0) {
//                 doc.setFont("helvetica", "normal");
//                 doc.setFontSize(9);
//                 doc.setTextColor(100, 116, 139);

//                 doc.text(
//                     descLines,
//                     29,
//                     currentY + titleLines.length * 5
//                 );
//             }

//             // Notes line
//             const lineY = currentY + rowHeight - 3;

//             doc.setDrawColor(226, 232, 240);
//             doc.line(17, lineY, pageWidth - 17, lineY);

//             currentY += rowHeight;
//         });

//     } else if (data.metadata.type === "Kanban") {

//         // KANBAN LANDSCAPE
//         const columns = [
//             { id: "todo", title: "TO DO" },
//             { id: "progress", title: "IN PROGRESS" },
//             { id: "done", title: "DONE" }
//         ];

//         const margin = 15;
//         const gap = 6;
//         const columnWidth =
//             (pageWidth - margin * 2 - gap * 2) / 3;

//         const startY = 43;

//         columns.forEach((column, index) => {

//             const x = margin + index * (columnWidth + gap);

//             const columnTasks = tasks
//                 .filter(task => task.column === column.id)
//                 .sort((a, b) => a.position - b.position);

//             // Column header
//             doc.setFillColor(30, 41, 59);
//             doc.roundedRect(
//                 x,
//                 startY,
//                 columnWidth,
//                 12,
//                 2,
//                 2,
//                 "F"
//             );

//             doc.setFont("helvetica", "bold");
//             doc.setFontSize(10);
//             doc.setTextColor(255, 255, 255);

//             doc.text(
//                 column.title,
//                 x + 5,
//                 startY + 8
//             );

//             let taskY = startY + 18;

//             columnTasks.forEach(task => {

//                 const titleLines = doc.splitTextToSize(
//                     task.title,
//                     columnWidth - 12
//                 );

//                 const descLines = doc.splitTextToSize(
//                     task.desc || "",
//                     columnWidth - 12
//                 );

//                 const cardHeight = Math.max(
//                     23,
//                     10 + titleLines.length * 5 + descLines.length * 4
//                 );

//                 if (taskY + cardHeight > pageHeight - 15) {
//                     // Les cartes trop nombreuses sont reportées
//                     // sur une nouvelle page.
//                     doc.addPage();
//                     taskY = 20;

//                     doc.setFont("helvetica", "bold");
//                     doc.setFontSize(10);
//                     doc.setTextColor(30, 41, 59);
//                     doc.text(
//                         `${column.title} (continued)`,
//                         x,
//                         taskY
//                     );

//                     taskY += 7;
//                 }

//                 doc.setDrawColor(203, 213, 225);
//                 doc.setFillColor(248, 250, 252);

//                 doc.roundedRect(
//                     x,
//                     taskY,
//                     columnWidth,
//                     cardHeight,
//                     2,
//                     2,
//                     "FD"
//                 );

//                 doc.setFont("helvetica", "bold");
//                 doc.setFontSize(10);
//                 doc.setTextColor(30, 41, 59);

//                 doc.text(
//                     titleLines,
//                     x + 5,
//                     taskY + 7
//                 );

//                 if (descLines.length > 0) {
//                     doc.setFont("helvetica", "normal");
//                     doc.setFontSize(8);
//                     doc.setTextColor(100, 116, 139);

//                     doc.text(
//                         descLines,
//                         x + 5,
//                         taskY + 9 + titleLines.length * 5
//                     );
//                 }

//                 taskY += cardHeight + 4;
//             });
//         });

//     } else {

//         // WEEKLY / OTHER PLANNERS
//         const rows = tasks.map(task => [
//             task.title,
//             task.desc || "",
//             task.column,
//             task.status ? "Completed" : "Pending",
//             task.startTime || "",
//             task.endTime || ""
//         ]);

//         autoTable(doc, {
//             startY: 43,

//             head: [[
//                 "Task",
//                 "Description",
//                 "Column",
//                 "Status",
//                 "Start",
//                 "End"
//             ]],

//             body: rows,

//             theme: "grid",

//             styles: {
//                 fontSize: 9,
//                 cellPadding: 4,
//                 overflow: "linebreak"
//             },

//             headStyles: {
//                 fillColor: [30, 41, 59],
//                 textColor: 255
//             },

//             alternateRowStyles: {
//                 fillColor: [241, 245, 249]
//             },

//             didDrawPage: () => {
//                 doc.setFontSize(8);
//                 doc.setTextColor(120);

//                 doc.text(
//                     "Peerly - Weekly Planner",
//                     15,
//                     pageHeight - 8
//                 );

//                 doc.text(
//                     `Page ${doc.getNumberOfPages()}`,
//                     pageWidth - 25,
//                     pageHeight - 8
//                 );
//             }
//         });
//     }

//     // FOOTER
//     const totalPages = doc.getNumberOfPages();

//     for (let i = 1; i <= totalPages; i++) {
//         doc.setPage(i);

//         doc.setFontSize(8);
//         doc.setTextColor(120, 120, 120);

//         doc.text(
//             `Peerly | ${i}/${totalPages}`,
//             pageWidth - 15,
//             pageHeight - 8,
//             { align: "right" }
//         );
//     }

//     doc.save(filename);
// }



export function parsePeerlyPlannerJSON(
    json: string
): PeerlyPlannerFile {

    const data = JSON.parse(json);

    if (
        data.format !== "peerly-planner" ||
        data.version !== 1 ||
        !["backup", "clone"].includes(data.purpose)
    ) {
        throw new Error("Invalid Peerly planner file.");
    }

    if (
        !data.metadata ||
        typeof data.metadata.title !== "string" ||
        typeof data.metadata.type !== "string" ||
        !Array.isArray(data.tasks)
    ) {
        throw new Error("Missing planner information.");
    }

    if (
        data.purpose === "clone" &&
        !["exact", "fresh"].includes(data.copyMode)
    ) {
        throw new Error("Invalid copy mode.");
    }

    if (
        data.purpose === "backup" &&
        data.copyMode !== null
    ) {
        throw new Error("Invalid backup configuration.");
    }

    const validColumns = ["todo", "progress", "done", "none"];

    for (const task of data.tasks) {
        if (
            typeof task.title !== "string" ||
            typeof task.desc !== "string" ||
            typeof task.status !== "boolean" ||
            typeof task.position !== "number" ||
            !validColumns.includes(task.column)
        ) {
            throw new Error("Invalid task information.");
        }
    }

    return data as PeerlyPlannerFile;
}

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
//     lines.push(`Exported: ${data.metadata.exportedAt}`);
//     lines.push("");

//     lines.push("TASKS");
//     lines.push("-----");
//     lines.push("");

//     data.tasks.forEach((task, index) => {
//         lines.push(`${index + 1}. ${task.title}`);

//         if (task.desc) {
//             lines.push(`   Description: ${task.desc}`);
//         }

//         lines.push(`   Status: ${task.status ? "Completed" : "Pending"}`);
//         lines.push(`   Column: ${task.column}`);

//         if (task.owner) {
//             lines.push(`   Owner: ${task.owner}`);
//         }

//         lines.push("");
//     });

//     const content = lines.join("\n");

//     const blob = new Blob(
//         ["\uFEFF", content],
//         { type: "text/plain;charset=utf-8" }
//     );

//     downloadBlob(blob, filename);
// }
