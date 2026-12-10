// import { useTranslation } from 'react-i18next'
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { PlannerToExport } from "./plannerSerializer";

type RGB = [number, number, number];

// ------------------------------------
// PEERLY SOFT PALETTE
// ------------------------------------

const COLORS = {
    primary: [143, 166, 157] as RGB,
    primaryDark: [91, 119, 108] as RGB,
    background: [250, 249, 246] as RGB,
    light: [239, 243, 239] as RGB,
    text: [55, 65, 60] as RGB,
    muted: [135, 140, 135] as RGB,
    border: [220, 225, 219] as RGB,
    white: [255, 255, 255] as RGB,
    completed: [228, 237, 228] as RGB,
};

// ------------------------------------
// HELPERS
// ------------------------------------

function safeFilename(title: string): string {
    return title
        .trim()
        .replace(/[^a-z0-9-_]/gi, "_");
}

function formatDate(value: string): string {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return value;
    }

    return date.toLocaleDateString("fr-FR");
}

    function getDays(t: (key: string) => string) {
        return [
            t("plannerPDF.weekly.monday"),
            t("plannerPDF.weekly.tuesday"),
            t("plannerPDF.weekly.wednesday"),
            t("plannerPDF.weekly.thursday"),
            t("plannerPDF.weekly.friday"),
            t("plannerPDF.weekly.saturday"),
            t("plannerPDF.weekly.sunday")
        ];
    }

// ------------------------------------
// HEADER
// ------------------------------------

function addHeader(
    doc: jsPDF,
    title: string,
    type: string
) {
    const width = doc.internal.pageSize.getWidth();

    doc.setFillColor(...COLORS.background);
    doc.rect(0, 0, width, 30, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.setTextColor(...COLORS.primaryDark);

    const titleLines = doc.splitTextToSize(
        title,
        width - 28
    );

    doc.text(titleLines.slice(0, 1), 14, 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...COLORS.muted);

    doc.text(
        `${type} | ${new Date().toLocaleDateString("fr-FR")}`,
        14,
        23
    );

    doc.setDrawColor(...COLORS.border);
    doc.line(14, 30, width - 14, 30);
}

// ------------------------------------
// FOOTER
// ------------------------------------

function addFooter(doc: jsPDF, t: (key: string) => string) {
    const pageCount = doc.getNumberOfPages();

    for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);

        const width = doc.internal.pageSize.getWidth();
        const height = doc.internal.pageSize.getHeight();

        doc.setDrawColor(...COLORS.border);

        doc.line(
            14,
            height - 13,
            width - 14,
            height - 13
        );

        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(...COLORS.muted);

        doc.text(
            `${t("plannerPDF.common.appName")} | ${t("plannerPDF.common.page")} ${i}/${pageCount}`,
            width - 14,
            height - 7,
            { align: "right" }
        );
    }
}

// ====================================
// 1. TODO LIST - PORTRAIT
// ====================================

// function generateTodoPDF(
//     list: PlannerToExport,
//     doc: jsPDF
// ) {
//     addHeader(doc, list.title, "To-Do List");

//     const tasks = [...list.fullTasks].sort(
//         (a, b) => a.position - b.position
//     );

//     const rows = tasks.map(task => ({
//         task,
//         title: task.title,
//         date: formatDate(task.createdAt),
//         description: task.desc || "",
//         status: task.status ? "[X]" : "[ ]",
//         notes:
//             "\n\n____________________________\n\n____________________________"
//     }));

//     autoTable(doc, {
//         startY: 37,

//         margin: {
//             top: 37,
//             left: 14,
//             right: 14,
//             bottom: 18
//         },

//         head: [[
//             "",
//             "TASK",
//             "DATE",
//             "NOTES"
//         ]],

//         body: rows.map(row => [
//             row.status,
//             `${row.title}${row.description ? `\n${row.description}` : ""}`,
//             row.date,
//             row.notes
//         ]),

//         theme: "grid",

//         styles: {
//             font: "helvetica",
//             fontSize: 9,
//             cellPadding: 4,
//             textColor: COLORS.text,
//             lineColor: COLORS.border,
//             lineWidth: 0.2,
//             valign: "middle",
//             overflow: "linebreak"
//         },

//         headStyles: {
//             fillColor: COLORS.primary,
//             textColor: COLORS.white,
//             fontStyle: "bold",
//             halign: "center",
//             fontSize: 9
//         },

//         columnStyles: {
//             0: {
//                 cellWidth: 13,
//                 halign: "center",
//                 fontStyle: "bold"
//             },
//             1: {
//                 cellWidth: 75
//             },
//             2: {
//                 cellWidth: 22,
//                 halign: "center",
//                 fontSize: 8
//             },
//             3: {
//                 cellWidth: "auto",
//                 fontSize: 8,
//                 textColor: COLORS.muted
//             }
//         },

//         didParseCell(data) {
//             if (data.section !== "body") return;

//             const row = rows[data.row.index];

//             if (!row) return;

//             if (data.column.index === 0) {
//                 data.cell.styles.fillColor =
//                     row.task.status
//                         ? COLORS.completed
//                         : COLORS.background;

//                 data.cell.styles.textColor =
//                     COLORS.primaryDark;
//             }

//             if (
//                 data.column.index === 1 &&
//                 row.task.status
//             ) {
//                 data.cell.styles.textColor = COLORS.muted;
//                 data.cell.styles.fontStyle = "normal";
//             }

//             if (data.column.index === 3) {
//                 data.cell.styles.fillColor = COLORS.background;
//             }
//         },

//         rowPageBreak: "avoid",
//         showHead: "everyPage"
//     });

//     // Empty list
//     if (tasks.length === 0) {
//         doc.setFont("helvetica", "normal");
//         doc.setFontSize(11);
//         doc.setTextColor(...COLORS.muted);

//         doc.text(
//             "No tasks yet. Use this space to write your tasks.",
//             15,
//             48
//         );
//     }
// }

    function generateTodoPDF(
            list: PlannerToExport,
            doc: jsPDF,
            t: (key: string) => string
        ) {
            addHeader(
                doc,
                list.title,
                t("plannerPDF.todo.documentType")
            );

            const tasks = [...list.fullTasks].sort(
                (a, b) => a.position - b.position
            );

            const rows = tasks.map(task => ({
                task,
                title: task.title,
                date: formatDate(task.createdAt),
                description: task.desc || "",
                status: task.status ? "[X]" : "[ ]",
                notes:
                    "\n\n____________________________\n\n____________________________"
            }));
            autoTable(doc, {
                startY: 37,

                margin: {
                    top: 37,
                    left: 14,
                    right: 14,
                    bottom: 18
                },

                head: [[
                    "",
                    t("plannerPDF.todo.taskColumn"),
                    t("plannerPDF.todo.dateColumn"),
                    t("plannerPDF.todo.notesColumn")
                ]],

                body: rows.map(row => [
                    row.status,
                    `${row.title}${row.description ? `\n${row.description}` : ""}`,
                    row.date,
                    row.notes
                ]),

                theme: "grid",

                styles: {
                    font: "helvetica",
                    fontSize: 9,
                    cellPadding: 4,
                    textColor: COLORS.text,
                    lineColor: COLORS.border,
                    lineWidth: 0.2,
                    valign: "middle",
                    overflow: "linebreak"
                },

                headStyles: {
                    fillColor: COLORS.primary,
                    textColor: COLORS.white,
                    fontStyle: "bold",
                    halign: "center",
                    fontSize: 9
                },

                columnStyles: {
                    0: {
                        cellWidth: 13,
                        halign: "center",
                        fontStyle: "bold"
                    },
                    1: {
                        cellWidth: 75
                    },
                    2: {
                        cellWidth: 22,
                        halign: "center",
                        fontSize: 8
                    },
                    3: {
                        cellWidth: "auto",
                        fontSize: 8,
                        textColor: COLORS.muted
                    }
                },

                didParseCell(data) {
                    if (data.section !== "body") return;

                    const row = rows[data.row.index];

                    if (!row) return;

                    if (data.column.index === 0) {
                        data.cell.styles.fillColor =
                            row.task.status
                                ? COLORS.completed
                                : COLORS.background;

                        data.cell.styles.textColor =
                            COLORS.primaryDark;
                    }

                    if (
                        data.column.index === 1 &&
                        row.task.status
                    ) {
                        data.cell.styles.textColor = COLORS.muted;
                        data.cell.styles.fontStyle = "normal";
                    }

                    if (data.column.index === 3) {
                        data.cell.styles.fillColor = COLORS.background;
                    }
                },

                rowPageBreak: "avoid",
                showHead: "everyPage"
            });

            // Empty list
            if (tasks.length === 0) {
                doc.setFont("helvetica", "normal");
                doc.setFontSize(11);
                doc.setTextColor(...COLORS.muted);

                doc.text(
                    t("plannerPDF.todo.emptyState"),
                    15,
                    48
                );
            }
    }

// ====================================
// 2. KANBAN - LANDSCAPE
// ====================================

// function generateKanbanPDF(
//     list: PlannerToExport,
//     doc: jsPDF
// ) {
//     const pageWidth = doc.internal.pageSize.getWidth();
//     const pageHeight = doc.internal.pageSize.getHeight();

//     const columns = [
//         { id: "todo", title: "TO DO" },
//         { id: "progress", title: "IN PROGRESS" },
//         { id: "done", title: "DONE" }
//     ] as const;

//     const margin = 12;
//     const gap = 5;
//     const top = 37;
//     const cardHeight = 42;
//     const cardGap = 5;

//     const columnWidth =
//         (pageWidth - margin * 2 - gap * 2) / 3;

//     const availableHeight = pageHeight - top - 20;

//     const cardsPerPage = Math.max(
//         1,
//         Math.floor(
//             (availableHeight - 16) / (cardHeight + cardGap)
//         )
//     );

//     const columnTasks = columns.map(column => ({
//         ...column,
//         tasks: [...list.fullTasks]
//             .filter(task => task.column === column.id)
//             .sort((a, b) => a.position - b.position)
//     }));

//     const maxPages = Math.max(
//         1,
//         ...columnTasks.map(column =>
//             Math.ceil(column.tasks.length / cardsPerPage)
//         )
//     );

//     for (let page = 0; page < maxPages; page++) {
//         if (page > 0) {
//             doc.addPage("a4", "landscape");
//         }

//         addHeader(doc, list.title, "Kanban Board");

//         columnTasks.forEach((column, index) => {
//             const x = margin + index * (columnWidth + gap);

//             // Column header
//             doc.setFillColor(...COLORS.primary);

//             doc.roundedRect(
//                 x,
//                 top,
//                 columnWidth,
//                 12,
//                 2,
//                 2,
//                 "F"
//             );

//             doc.setFont("helvetica", "bold");
//             doc.setFontSize(9);
//             doc.setTextColor(...COLORS.white);

//             doc.text(
//                 column.title,
//                 x + columnWidth / 2,
//                 top + 8,
//                 { align: "center" }
//             );

//             const start = page * cardsPerPage;

//             const pageTasks = column.tasks.slice(
//                 start,
//                 start + cardsPerPage
//             );

//             pageTasks.forEach((task, taskIndex) => {
//                 const y = top + 17 +
//                     taskIndex * (cardHeight + cardGap);

//                 // Card background
//                 doc.setFillColor(
//                     ...(task.status
//                         ? COLORS.completed
//                         : COLORS.light)
//                 );

//                 doc.setDrawColor(...COLORS.border);

//                 doc.roundedRect(
//                     x,
//                     y,
//                     columnWidth,
//                     cardHeight,
//                     2,
//                     2,
//                     "FD"
//                 );

//                 // Task title
//                 doc.setFont("helvetica", "bold");
//                 doc.setFontSize(9);
//                 doc.setTextColor(...COLORS.text);

//                 const titleLines = doc.splitTextToSize(
//                     task.title,
//                     columnWidth - 10
//                 );

//                 doc.text(
//                     titleLines.slice(0, 2),
//                     x + 5,
//                     y + 7
//                 );

//                 // Description
//                 doc.setFont("helvetica", "normal");
//                 doc.setFontSize(7);
//                 doc.setTextColor(...COLORS.muted);

//                 const descLines = doc.splitTextToSize(
//                     task.desc || "",
//                     columnWidth - 10
//                 );

//                 doc.text(
//                     descLines.slice(0, 3),
//                     x + 5,
//                     y + 18
//                 );

//                 // Writing line
//                 doc.setDrawColor(...COLORS.border);

//                 doc.line(
//                     x + 5,
//                     y + cardHeight - 6,
//                     x + columnWidth - 5,
//                     y + cardHeight - 6
//                 );
//             });
//         });
//     }
// }

function generateKanbanPDF(
    list: PlannerToExport,
    doc: jsPDF,
    t: (key: string) => string
) {
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    const columns = [
        {
            id: "todo",
            title: t("plannerPDF.kanban.todoColumn")
        },
        {
            id: "progress",
            title: t("plannerPDF.kanban.progressColumn")
        },
        {
            id: "done",
            title: t("plannerPDF.kanban.doneColumn")
        }
    ] as const;

    const margin = 12;
    const gap = 5;
    const top = 37;
    const cardHeight = 42;
    const cardGap = 5;

    const columnWidth =
        (pageWidth - margin * 2 - gap * 2) / 3;

    const availableHeight = pageHeight - top - 20;

    const cardsPerPage = Math.max(
        1,
        Math.floor(
            (availableHeight - 16) / (cardHeight + cardGap)
        )
    );

    const columnTasks = columns.map(column => ({
        ...column,
        tasks: [...list.fullTasks]
            .filter(task => task.column === column.id)
            .sort((a, b) => a.position - b.position)
    }));

    const maxPages = Math.max(
        1,
        ...columnTasks.map(column =>
            Math.ceil(column.tasks.length / cardsPerPage)
        )
    );

    for (let page = 0; page < maxPages; page++) {
        if (page > 0) {
            doc.addPage("a4", "landscape");
        }

        addHeader(
            doc,
            list.title,
            t("plannerPDF.kanban.documentType")
        );

        columnTasks.forEach((column, index) => {
            const x = margin + index * (columnWidth + gap);

            // Column header
            doc.setFillColor(...COLORS.primary);

            doc.roundedRect(
                x,
                top,
                columnWidth,
                12,
                2,
                2,
                "F"
            );

            doc.setFont("helvetica", "bold");
            doc.setFontSize(9);
            doc.setTextColor(...COLORS.white);

            doc.text(
                column.title,
                x + columnWidth / 2,
                top + 8,
                { align: "center" }
            );

            const start = page * cardsPerPage;

            const pageTasks = column.tasks.slice(
                start,
                start + cardsPerPage
            );

            pageTasks.forEach((task, taskIndex) => {
                const y = top + 17 +
                    taskIndex * (cardHeight + cardGap);

                // Card background
                doc.setFillColor(
                    ...(task.status
                        ? COLORS.completed
                        : COLORS.light)
                );

                doc.setDrawColor(...COLORS.border);

                doc.roundedRect(
                    x,
                    y,
                    columnWidth,
                    cardHeight,
                    2,
                    2,
                    "FD"
                );

                // Task title
                doc.setFont("helvetica", "bold");
                doc.setFontSize(9);
                doc.setTextColor(...COLORS.text);

                const titleLines = doc.splitTextToSize(
                    task.title,
                    columnWidth - 10
                );

                doc.text(
                    titleLines.slice(0, 2),
                    x + 5,
                    y + 7
                );

                // Description
                doc.setFont("helvetica", "normal");
                doc.setFontSize(7);
                doc.setTextColor(...COLORS.muted);

                const descLines = doc.splitTextToSize(
                    task.desc || "",
                    columnWidth - 10
                );

                doc.text(
                    descLines.slice(0, 3),
                    x + 5,
                    y + 18
                );

                // Writing line
                doc.setDrawColor(...COLORS.border);

                doc.line(
                    x + 5,
                    y + cardHeight - 6,
                    x + columnWidth - 5,
                    y + cardHeight - 6
                );
            });
        });
    }
}

// ====================================
// 3. WEEKLY - LANDSCAPE
// ====================================

// function generateWeeklyPDF(
//     list: PlannerToExport,
//     doc: jsPDF
// ) {
//     const days = getDays();

//     const pageWidth = doc.internal.pageSize.getWidth();

//     const margin = 9;
//     const gap = 2;

//     const columnWidth =
//         (pageWidth - margin * 2 - gap * 6) / 7;

//     function getDayIndex(
//         dueDate?: string | null
//     ): number | null {
//         if (!dueDate) return null;

//         const datePart = dueDate.slice(0, 10);

//         if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
//             return null;
//         }

//         const date = new Date(`${datePart}T00:00:00Z`);

//         if (
//             Number.isNaN(date.getTime()) ||
//             date.toISOString().slice(0, 10) !== datePart
//         ) {
//             return null;
//         }

//         return (date.getUTCDay() + 6) % 7;
//     }

//     console.log(
//         "WEEKLY TASK DEBUG:",
//         list.fullTasks.map(task => ({
//             title: task.title,
//             dueDate: task.dueDate,
//             dueDateType: typeof task.dueDate,
//             startTime: task.startTime,
//             endTime: task.endTime
//         }))
//     );

//     const dayColumns = days.map((day, index) => ({
//         day,
//         tasks: [...list.fullTasks]
//             .filter(task => getDayIndex(task.dueDate) === index)
//             .sort((a, b) =>
//                 (a.startTime ?? "").localeCompare(
//                     b.startTime ?? ""
//                 )
//             )
//     }));

//     // Divide tasks into pages
//     const tasksPerPage = 3;

//     const maxPages = Math.max(
//         1,
//         ...dayColumns.map(column =>
//             Math.ceil(column.tasks.length / tasksPerPage)
//         )
//     );

//     for (let page = 0; page < maxPages; page++) {
//         if (page > 0) {
//             doc.addPage("a4", "landscape");
//         }

//         addHeader(doc, list.title, "Weekly Planner");

//         const top = 37;
//         const headerHeight = 11;
//         const cardHeight = 40;
//         const cardGap = 4;

//         dayColumns.forEach((column, index) => {
//             const x = margin + index * (columnWidth + gap);

//             // Day header
//             doc.setFillColor(...COLORS.primary);

//             doc.roundedRect(
//                 x,
//                 top,
//                 columnWidth,
//                 headerHeight,
//                 1.5,
//                 1.5,
//                 "F"
//             );

//             doc.setFont("helvetica", "bold");
//             doc.setFontSize(7);
//             doc.setTextColor(...COLORS.white);

//             doc.text(
//                 column.day.slice(0, 3).toUpperCase(),
//                 x + columnWidth / 2,
//                 top + 7,
//                 { align: "center" }
//             );

//             const pageTasks = column.tasks.slice(
//                 page * tasksPerPage,
//                 (page + 1) * tasksPerPage
//             );

//             pageTasks.forEach((task, taskIndex) => {
//                 const y = top + 15 +
//                     taskIndex * (cardHeight + cardGap);

//                 doc.setFillColor(...COLORS.light);
//                 doc.setDrawColor(...COLORS.border);

//                 doc.roundedRect(
//                     x,
//                     y,
//                     columnWidth,
//                     cardHeight,
//                     1.5,
//                     1.5,
//                     "FD"
//                 );

//                 // Time
//                 doc.setFont("helvetica", "bold");
//                 doc.setFontSize(6);
//                 doc.setTextColor(...COLORS.primaryDark);

//                 const time = task.startTime
//                     ? `${task.startTime}${task.endTime ? `-${task.endTime}` : ""}`
//                     : "";

//                 if (time) {
//                     doc.text(time, x + 2, y + 5);
//                 }

//                 // Title
//                 doc.setFont("helvetica", "bold");
//                 doc.setFontSize(6.5);
//                 doc.setTextColor(...COLORS.text);

//                 const titleLines = doc.splitTextToSize(
//                     task.title,
//                     columnWidth - 4
//                 );

//                 doc.text(
//                     titleLines.slice(0, 3),
//                     x + 2,
//                     y + 11
//                 );

//                 // Description
//                 doc.setFont("helvetica", "normal");
//                 doc.setFontSize(5.5);
//                 doc.setTextColor(...COLORS.muted);

//                 const descLines = doc.splitTextToSize(
//                     task.desc || "",
//                     columnWidth - 4
//                 );

//                 doc.text(
//                     descLines.slice(0, 3),
//                     x + 2,
//                     y + 23
//                 );
//             });

//             // Empty writing area
//             if (page === 0 && column.tasks.length === 0) {
//                 doc.setDrawColor(...COLORS.border);

//                 doc.roundedRect(
//                     x,
//                     top + 15,
//                     columnWidth,
//                     cardHeight,
//                     1.5,
//                     1.5,
//                     "S"
//                 );
//             }
//         });
//     }
// }

function generateWeeklyPDF(
    list: PlannerToExport,
    doc: jsPDF,
    t: (key: string) => string
) {
    const days = getDays(t);

    const pageWidth = doc.internal.pageSize.getWidth();

    const margin = 9;
    const gap = 2;

    const columnWidth =
        (pageWidth - margin * 2 - gap * 6) / 7;

    function getDayIndex(
        dueDate?: string | null
    ): number | null {
        if (!dueDate) return null;

        const datePart = dueDate.slice(0, 10);

        if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
            return null;
        }

        const date = new Date(`${datePart}T00:00:00Z`);

        if (
            Number.isNaN(date.getTime()) ||
            date.toISOString().slice(0, 10) !== datePart
        ) {
            return null;
        }

        return (date.getUTCDay() + 6) % 7;
    }

    const dayColumns = days.map((day, index) => ({
        day,
        tasks: [...list.fullTasks]
            .filter(task => getDayIndex(task.dueDate) === index)
            .sort((a, b) =>
                (a.startTime ?? "").localeCompare(
                    b.startTime ?? ""
                )
            )
    }));

    // Divide tasks into pages
    const tasksPerPage = 3;

    const maxPages = Math.max(
        1,
        ...dayColumns.map(column =>
            Math.ceil(column.tasks.length / tasksPerPage)
        )
    );

    for (let page = 0; page < maxPages; page++) {
        if (page > 0) {
            doc.addPage("a4", "landscape");
        }

        addHeader(
            doc,
            list.title,
            t("plannerPDF.weekly.documentType")
        );

        const top = 37;
        const headerHeight = 11;
        const cardHeight = 40;
        const cardGap = 4;

        dayColumns.forEach((column, index) => {
            const x = margin + index * (columnWidth + gap);

            // Day header
            doc.setFillColor(...COLORS.primary);

            doc.roundedRect(
                x,
                top,
                columnWidth,
                headerHeight,
                1.5,
                1.5,
                "F"
            );

            doc.setFont("helvetica", "bold");
            doc.setFontSize(7);
            doc.setTextColor(...COLORS.white);

            doc.text(
                column.day.slice(0, 3).toUpperCase(),
                x + columnWidth / 2,
                top + 7,
                { align: "center" }
            );

            const pageTasks = column.tasks.slice(
                page * tasksPerPage,
                (page + 1) * tasksPerPage
            );

            pageTasks.forEach((task, taskIndex) => {
                const y = top + 15 +
                    taskIndex * (cardHeight + cardGap);

                doc.setFillColor(...COLORS.light);
                doc.setDrawColor(...COLORS.border);

                doc.roundedRect(
                    x,
                    y,
                    columnWidth,
                    cardHeight,
                    1.5,
                    1.5,
                    "FD"
                );

                // Time
                doc.setFont("helvetica", "bold");
                doc.setFontSize(6);
                doc.setTextColor(...COLORS.primaryDark);

                const time = task.startTime
                    ? `${task.startTime}${task.endTime ? `-${task.endTime}` : ""}`
                    : "";

                if (time) {
                    doc.text(time, x + 2, y + 5);
                }

                // Title
                doc.setFont("helvetica", "bold");
                doc.setFontSize(6.5);
                doc.setTextColor(...COLORS.text);

                const titleLines = doc.splitTextToSize(
                    task.title,
                    columnWidth - 4
                );

                doc.text(
                    titleLines.slice(0, 3),
                    x + 2,
                    y + 11
                );

                // Description
                doc.setFont("helvetica", "normal");
                doc.setFontSize(5.5);
                doc.setTextColor(...COLORS.muted);

                const descLines = doc.splitTextToSize(
                    task.desc || "",
                    columnWidth - 4
                );

                doc.text(
                    descLines.slice(0, 3),
                    x + 2,
                    y + 23
                );
            });

            // Empty writing area
            if (page === 0 && column.tasks.length === 0) {
                doc.setDrawColor(...COLORS.border);

                doc.roundedRect(
                    x,
                    top + 15,
                    columnWidth,
                    cardHeight,
                    1.5,
                    1.5,
                    "S"
                );
            }
        });
    }
}

// ====================================
// MAIN PDF EXPORT
// ====================================

// export function downloadPlannerPDF(
//     list: PlannerToExport,
//     filename?: string
// ) {
//     const orientation =
//         list.type === "To-Do"
//             ? "portrait"
//             : "landscape";

//     const doc = new jsPDF({
//         orientation,
//         unit: "mm",
//         format: "a4"
//     });

//     switch (list.type) {
//         case "To-Do":
//             generateTodoPDF(list, doc);
//             break;

//         case "Kanban":
//             generateKanbanPDF(list, doc);
//             break;

//         case "Weekly":
//             generateWeeklyPDF(list, doc);
//             break;

//         default:
//             generateTodoPDF(list, doc);
//             break;
//     }

//     addFooter(doc);

//     doc.save(
//         filename || `${safeFilename(list.title)}.pdf`
//     );
// }

export function downloadPlannerPDF(
    list: PlannerToExport,
    filename: string | undefined,
    t: (key: string) => string
) {
    const orientation =
        list.type === "To-Do"
            ? "portrait"
            : "landscape";

    const doc = new jsPDF({
        orientation,
        unit: "mm",
        format: "a4"
    });

    switch (list.type) {
        case "To-Do":
            generateTodoPDF(list, doc, t);
            break;

        case "Kanban":
            generateKanbanPDF(list, doc, t);
            break;

        case "Weekly":
            generateWeeklyPDF(list, doc, t);
            break;

        default:
            generateTodoPDF(list, doc, t);
            break;
    }

    addFooter(doc, t);

    doc.save(
        filename || `${safeFilename(list.title)}.pdf`
    );
}
