
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { PlannerToExport } from "./plannerSerializer";

// type PdfTask = PlannerToExport["fullTasks"][number];

const COLORS = {
    primary: [45, 85, 140] as [number, number, number],
    light: [240, 244, 249] as [number, number, number],
    text: [40, 40, 40] as [number, number, number],
    muted: [120, 120, 120] as [number, number, number],
    border: [210, 215, 220] as [number, number, number],
};

function safeFilename(title: string) {
    return title.trim().replace(/[^a-z0-9-_]/gi, "_");
}

function addHeader(
    doc: jsPDF,
    title: string,
    type: string
) {
    const pageWidth = doc.internal.pageSize.getWidth();

    doc.setFillColor(...COLORS.primary);
    doc.rect(0, 0, pageWidth, 25, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);

    doc.text(title, 14, 11);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);

    doc.text(
        `${type} | Exported on ${new Date().toLocaleDateString("fr-FR")}`,
        14,
        19
    );

    doc.setTextColor(...COLORS.text);
}

function addFooter(doc: jsPDF) {
    const pageCount = doc.getNumberOfPages();

    for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);

        const width = doc.internal.pageSize.getWidth();
        const height = doc.internal.pageSize.getHeight();

        doc.setFontSize(8);
        doc.setTextColor(...COLORS.muted);

        doc.text(
            `Peerly | Page ${i}/${pageCount}`,
            width - 14,
            height - 7,
            { align: "right" }
        );
    }
}

// ------------------------------------
// TODO LIST - PORTRAIT
// ------------------------------------

// function generateTodoPDF(
//     list: PlannerToExport,
//     doc: jsPDF
// ) {
//     addHeader(doc, list.title, "To-Do List");

//     const tasks = [...list.fullTasks].sort(
//         (a, b) => a.position - b.position
//     );

//     autoTable(doc, {
//         startY: 33,

//         margin: {
//             top: 33,
//             left: 14,
//             right: 14,
//             bottom: 18
//         },

//         head: [["Done", "Task"]],

//         body: tasks.map(task => [
//             task.status ? "[X]" : "[ ]",
//             `${task.title}\n${task.desc || ""}`
//         ]),

//         theme: "grid",

//         styles: {
//             font: "helvetica",
//             fontSize: 10,
//             cellPadding: 5,
//             textColor: COLORS.text,
//             lineColor: COLORS.border,
//             lineWidth: 0.2,
//             valign: "middle",
//             overflow: "linebreak"
//         },

//         headStyles: {
//             fillColor: COLORS.primary,
//             textColor: [255, 255, 255],
//             fontStyle: "bold"
//         },

//         columnStyles: {
//             0: {
//                 cellWidth: 20,
//                 halign: "center",
//                 fontStyle: "bold"
//             },
//             1: {
//                 cellWidth: "auto"
//             }
//         },

//         didParseCell(data) {
//             if (data.section === "body" && data.column.index === 1) {
//                 const task = tasks[data.row.index];

//                 if (task?.status) {
//                     data.cell.styles.textColor = COLORS.muted;
//                 }
//             }
//         },

//         rowPageBreak: "avoid",
//         showHead: "everyPage"
//     });
// }


// function generateTodoPDF(
//     list: PlannerToExport,
//     doc: jsPDF
// ) {
//     addHeader(doc, list.title, "To-Do List");

//     const pageWidth = doc.internal.pageSize.getWidth();
//     const pageHeight = doc.internal.pageSize.getHeight();

//     const tasks = [...list.fullTasks].sort(
//         (a, b) => a.position - b.position
//     );

//     const margin = 14;
//     const bottomMargin = 20;
//     const contentWidth = pageWidth - margin * 2;

//     let currentY = 34;

//     // Informations générales
//     doc.setFont("helvetica", "normal");
//     doc.setFontSize(9);
//     doc.setTextColor(...COLORS.muted);

//     doc.text("Date: ____________________", margin, currentY);
//     doc.text(
//         "Priority: ____________________",
//         pageWidth - margin,
//         currentY,
//         { align: "right" }
//     );

//     currentY += 12;

//     // Section title
//     doc.setFont("helvetica", "bold");
//     doc.setFontSize(12);
//     doc.setTextColor(...COLORS.text);

//     doc.text("MY TASKS", margin, currentY);

//     currentY += 6;

//     // Ligne de séparation
//     doc.setDrawColor(...COLORS.border);
//     doc.line(margin, currentY, pageWidth - margin, currentY);

//     currentY += 8;

//     tasks.forEach(task => {

//         const textWidth = contentWidth - 17;

//         // Calcul des lignes
//         doc.setFont("helvetica", "bold");
//         doc.setFontSize(10);

//         const titleLines = doc.splitTextToSize(
//             task.title,
//             textWidth
//         );

//         doc.setFont("helvetica", "normal");
//         doc.setFontSize(9);

//         const descLines = task.desc
//             ? doc.splitTextToSize(task.desc, textWidth)
//             : [];

//         const titleHeight = titleLines.length * 5;
//         const descHeight = descLines.length * 4.5;

//         const taskHeight = Math.max(
//             16,
//             titleHeight + descHeight + 8
//         );

//         // Saut de page
//         if (
//             currentY + taskHeight + 8 >
//             pageHeight - bottomMargin
//         ) {
//             doc.addPage("a4", "portrait");

//             addHeader(doc, list.title, "To-Do List");

//             currentY = 35;
//         }

//         // Checkbox
//         const checkboxX = margin + 1;
//         const checkboxY = currentY - 3;

//         doc.setDrawColor(100, 110, 125);
//         doc.setLineWidth(0.35);

//         doc.rect(
//             checkboxX,
//             checkboxY,
//             5,
//             5
//         );

//         // Coche si tâche terminée
//         if (task.status) {
//             doc.setDrawColor(40, 145, 95);
//             doc.setLineWidth(0.7);

//             doc.line(
//                 checkboxX + 1,
//                 checkboxY + 2.5,
//                 checkboxX + 2,
//                 checkboxY + 4
//             );

//             doc.line(
//                 checkboxX + 2,
//                 checkboxY + 4,
//                 checkboxX + 4.5,
//                 checkboxY + 0.8
//             );
//         }

//         // Titre de la tâche
//         doc.setFont("helvetica", "bold");
//         doc.setFontSize(10);

//         if (task.status) {
//             doc.setTextColor(...COLORS.muted);
//         } else {
//             doc.setTextColor(...COLORS.text);
//         }

//         doc.text(
//             titleLines,
//             margin + 11,
//             currentY
//         );

//         // Description
//         if (descLines.length > 0) {

//             doc.setFont("helvetica", "normal");
//             doc.setFontSize(9);
//             doc.setTextColor(...COLORS.muted);

//             doc.text(
//                 descLines,
//                 margin + 11,
//                 currentY + titleHeight
//             );
//         }

//         // Séparateur
//         const separatorY =
//             currentY + taskHeight - 3;

//         doc.setDrawColor(...COLORS.border);
//         doc.setLineWidth(0.2);

//         doc.line(
//             margin,
//             separatorY,
//             pageWidth - margin,
//             separatorY
//         );

//         currentY += taskHeight;
//     });

//     // Section notes
//     const notesHeight = 38;

//     if (
//         currentY + notesHeight >
//         pageHeight - bottomMargin
//     ) {
//         doc.addPage("a4", "portrait");
//         addHeader(doc, list.title, "To-Do List");
//         currentY = 35;
//     }

//     currentY += 5;

//     doc.setFont("helvetica", "bold");
//     doc.setFontSize(11);
//     doc.setTextColor(...COLORS.text);

//     doc.text("NOTES", margin, currentY);

//     currentY += 7;

//     // Lignes pour écrire à la main
//     doc.setDrawColor(...COLORS.border);

//     for (let i = 0; i < 4; i++) {

//         doc.line(
//             margin,
//             currentY + i * 8,
//             pageWidth - margin,
//             currentY + i * 8
//         );
//     }
// }


function generateTodoPDF(
    list: PlannerToExport,
    doc: jsPDF
) {
    addHeader(doc, list.title, "To-Do List");

    const tasks = [...list.fullTasks].sort(
        (a, b) => a.position - b.position
    );

    autoTable(doc, {
        startY: 33,

        margin: {
            top: 33,
            left: 14,
            right: 14,
            bottom: 18
        },

        head: [["", "TASK", "DATE"]],

        body: tasks.map(task => {
            const formattedDate = task.createdAt
                ? new Date(task.createdAt).toLocaleDateString("fr-FR")
                : "";

            return [
                task.status ? "[X]" : "[ ]",
                task.desc
                    ? `${task.title}\n${task.desc}`
                    : task.title,
                formattedDate
            ];
        }),

        theme: "plain",

        styles: {
            font: "helvetica",
            fontSize: 10,
            cellPadding: {
                top: 5,
                bottom: 5,
                left: 4,
                right: 4
            },
            textColor: COLORS.text,
            lineColor: COLORS.border,
            lineWidth: 0.15,
            valign: "middle",
            overflow: "linebreak"
        },

        headStyles: {
            fillColor: COLORS.primary,
            textColor: [255, 255, 255],
            fontStyle: "bold",
            fontSize: 9,
            cellPadding: 4
        },

        columnStyles: {
            0: {
                cellWidth: 15,
                halign: "center",
                fontStyle: "bold"
            },
            1: {
                cellWidth: "auto"
            },
            2: {
                cellWidth: 28,
                halign: "center",
                fontSize: 8,
                textColor: COLORS.muted
            }
        },

        alternateRowStyles: {
            fillColor: [248, 250, 252]
        },

        didParseCell(data) {
            if (data.section !== "body") return;

            const task = tasks[data.row.index];

            if (!task) return;

            if (data.column.index === 0 && task.status) {
                data.cell.styles.textColor = [22, 163, 74];
            }

            if (data.column.index === 1) {
                data.cell.styles.fontSize = 10;

                if (task.status) {
                    data.cell.styles.textColor = COLORS.muted;
                }
            }
        },

        didDrawCell(data) {
            if (
                data.section === "body" &&
                data.column.index === 1
            ) {
                const task = tasks[data.row.index];

                if (!task?.status) return;

                const cell = data.cell;

                const title = task.title;

                doc.setFont("helvetica", "bold");
                doc.setFontSize(10);

                const titleLines = doc.splitTextToSize(
                    title,
                    cell.width - 8
                );

                const titleY = cell.y + 7;

                titleLines.forEach((line: string, index: number) => {
                    const width = doc.getTextWidth(line);

                    doc.setDrawColor(...COLORS.muted);
                    doc.setLineWidth(0.25);

                    doc.line(
                        cell.x + 4,
                        titleY + index * 5 - 1,
                        cell.x + 4 + width,
                        titleY + index * 5 - 1
                    );
                });
            }
        },

        rowPageBreak: "avoid",
        showHead: "everyPage"
    });
}





// ------------------------------------
// KANBAN - LANDSCAPE
// ------------------------------------

function generateKanbanPDF(
    list: PlannerToExport,
    doc: jsPDF
) {
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    addHeader(doc, list.title, "Kanban Board");

    const columns = [
        { id: "todo", title: "TO DO" },
        { id: "progress", title: "IN PROGRESS" },
        { id: "done", title: "DONE" }
    ] as const;

    const margin = 12;
    const gap = 5;
    const top = 35;

    const columnWidth =
        (pageWidth - margin * 2 - gap * 2) / 3;

    const bottom = pageHeight - 15;

    const positions = columns.map((column, index) => ({
        ...column,
        x: margin + index * (columnWidth + gap),
        y: top
    }));

    // Column headers
    positions.forEach(column => {
        doc.setFillColor(...COLORS.primary);

        doc.roundedRect(
            column.x,
            column.y,
            columnWidth,
            11,
            2,
            2,
            "F"
        );

        doc.setTextColor(255, 255, 255);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(10);

        doc.text(
            column.title,
            column.x + columnWidth / 2,
            column.y + 7,
            { align: "center" }
        );
    });

    positions.forEach(column => {
        const tasks = [...list.fullTasks]
            .filter(task => task.column === column.id)
            .sort((a, b) => a.position - b.position);

        let y = top + 16;

        tasks.forEach(task => {
            doc.setFont("helvetica", "bold");
            doc.setFontSize(9);

            const titleLines = doc.splitTextToSize(
                task.title,
                columnWidth - 10
            );

            doc.setFont("helvetica", "normal");
            doc.setFontSize(8);

            const descLines = doc.splitTextToSize(
                task.desc || "",
                columnWidth - 10
            );

            const cardHeight = Math.max(
                20,
                10 + titleLines.length * 4 +
                descLines.length * 3.5 + 5
            );

            if (y + cardHeight > bottom) {
                doc.addPage("a4", "landscape");
                addHeader(doc, list.title, "Kanban Board");

                y = top + 16;

                // Recreate column headers
                positions.forEach(col => {
                    doc.setFillColor(...COLORS.primary);
                    doc.roundedRect(
                        col.x,
                        top,
                        columnWidth,
                        11,
                        2,
                        2,
                        "F"
                    );

                    doc.setTextColor(255, 255, 255);
                    doc.setFontSize(10);
                    doc.setFont("helvetica", "bold");
                    doc.text(
                        col.title,
                        col.x + columnWidth / 2,
                        top + 7,
                        { align: "center" }
                    );
                });
            }

            doc.setFillColor(...COLORS.light);
            doc.setDrawColor(...COLORS.border);

            doc.roundedRect(
                column.x,
                y,
                columnWidth,
                cardHeight,
                2,
                2,
                "FD"
            );

            doc.setTextColor(...COLORS.text);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(9);

            doc.text(
                titleLines,
                column.x + 5,
                y + 7
            );

            const descY =
                y + 7 + titleLines.length * 4;

            doc.setFont("helvetica", "normal");
            doc.setFontSize(8);
            doc.setTextColor(...COLORS.muted);

            doc.text(
                descLines,
                column.x + 5,
                descY
            );

            y += cardHeight + 4;
        });
    });
}

// ------------------------------------
// WEEKLY - LANDSCAPE
// ------------------------------------

function generateWeeklyPDF(
    list: PlannerToExport,
    doc: jsPDF
) {
    addHeader(doc, list.title, "Weekly Planner");

    const days = [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday"
    ];

    const tasksByDay = days.map((_, index) => {
        const tasks = list.fullTasks
            .filter(task => task.dayOfWeek === index)
            .sort((a, b) =>
                (a.startTime ?? "").localeCompare(
                    b.startTime ?? ""
                )
            );

        return tasks.length
            ? tasks.map(task => {
                const time = task.startTime
                    ? `${task.startTime}${task.endTime ? ` - ${task.endTime}` : ""}\n`
                    : "";

                return `${time}${task.title}${task.desc ? `\n${task.desc}` : ""}`;
            }).join("\n\n----------------\n\n")
            : " ";
    });

    autoTable(doc, {
        startY: 34,

        margin: {
            top: 34,
            left: 10,
            right: 10,
            bottom: 18
        },

        head: [days],
        body: [tasksByDay],

        theme: "grid",

        styles: {
            font: "helvetica",
            fontSize: 7,
            cellPadding: 3,
            valign: "top",
            minCellHeight: 125,
            overflow: "linebreak",
            textColor: COLORS.text,
            lineColor: COLORS.border,
            lineWidth: 0.2
        },

        headStyles: {
            fillColor: COLORS.primary,
            textColor: [255, 255, 255],
            fontStyle: "bold",
            halign: "center"
        },

        columnStyles: Object.fromEntries(
            days.map((_, index) => [
                index,
                { cellWidth: "auto" }
            ])
        ),

        rowPageBreak: "avoid"
    });
}

// ------------------------------------
// MAIN EXPORT FUNCTION
// ------------------------------------

export function downloadPlannerPDF(
    list: PlannerToExport,
    filename?: string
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
            generateTodoPDF(list, doc);
            break;

        case "Kanban":
            generateKanbanPDF(list, doc);
            break;

        case "Weekly":
            generateWeeklyPDF(list, doc);
            break;

        default:
            generateTodoPDF(list, doc);
    }

    addFooter(doc);

    doc.save(filename || `${safeFilename(list.title)}.pdf`);
}
