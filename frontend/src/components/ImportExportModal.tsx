import { useState } from "react";
import { X, Download, Upload, Send, ListChecks, Kanban, CalendarDays, FileUp } from "lucide-react";
import {serializePlanner, downloadPlannerJSON, downloadPlannerTXT, downloadPlannerCSV, parsePeerlyPlannerJSON, type PlannerToExport, type PeerlyPlannerFile} from "../utils/plannerSerializer";
import { downloadPlannerPDF } from "../utils/plannerPdf";

type ExportFormat = "json" | "txt" | "csv" | "pdf";


type PlannerList = PlannerToExport & {
    id: number;
};

type ImportExportModalProps = {
    lists: PlannerList[];
    action: "import" | "export" | "send" | null;
    onClose: () => void;
};

function ImportExportModal({
    lists,
    action,
    onClose
}: ImportExportModalProps) {

    const [selectedListId, setSelectedListId] = useState<number | null>(null);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [exactCopy, setExactCopy] = useState(true);
    const [importedPlanner, setImportedPlanner] = useState<PeerlyPlannerFile | null>(null);
    const [importError, setImportError] = useState("");
    const [exportFormat, setExportFormat] = useState<ExportFormat>("json");

    const selectedList = lists.find(
        list => list.id === selectedListId
    );

    function getTitle() {
        switch (action) {
            case "import":
                return "Import a planner";
            case "export":
                return "Export a planner";
            case "send":
                return "Send a planner";
            default:
                return "Planner";
        }
    }

    function getIcon(type: string) {
        switch (type) {
            case "Kanban":
                return <Kanban size={20} />;
            case "Weekly":
                return <CalendarDays size={20} />;
            default:
                return <ListChecks size={20} />;
        }
    }

//    function handleExport() {

//     if (!selectedList) return;

//     const purpose = action === "send"
//         ? "clone"
//         : "backup";

//     const jsonData = serializePlanner(
//         selectedList,
//         purpose,
//         action === "send"
//             ? (exactCopy ? "exact" : "fresh")
//             : null
//     );

//     const safeTitle = selectedList.title
//         .trim()
//         .replace(/[^a-z0-9-_]/gi, "_");

//     const suffix = action === "send"
//         ? (exactCopy ? "exact" : "fresh")
//         : "backup";

//     // SEND : toujours JSON
//     if (action === "send") {

//         downloadPlannerJSON(
//             jsonData,
//             `${safeTitle}_${suffix}.json`
//         );

//         return;
//     }

//     // EXPORT : format sélectionné
//     switch (exportFormat) {

//         case "json":

//             downloadPlannerJSON(
//                 jsonData,
//                 `${safeTitle}_${suffix}.json`
//             );

//             break;

//         case "txt":

//             downloadPlannerTXT(
//                 jsonData,
//                 `${safeTitle}_${suffix}.txt`
//             );

//             break;

//         case "csv":

//             downloadPlannerCSV(
//                 jsonData,
//                 `${safeTitle}_${suffix}.csv`
//             );

//             break;

//         case "pdf":

//             downloadPlannerPDF(
//                 jsonData,
//                 `${safeTitle}_${suffix}.pdf`
//             );

//             break;
//     }
// }


// function handleExport() {
//     if (!selectedList) return;

//     const purpose = action === "send"
//         ? "clone"
//         : "backup";

//     const jsonData = serializePlanner(
//         selectedList,
//         purpose,
//         action === "send"
//             ? (exactCopy ? "exact" : "fresh")
//             : null
//     );

//     const safeTitle = selectedList.title
//         .trim()
//         .replace(/[^a-z0-9-_]/gi, "_");

//     const suffix = action === "send"
//         ? (exactCopy ? "exact" : "fresh")
//         : "backup";

//     // SEND : toujours JSON
//     if (action === "send") {
//         downloadPlannerJSON(
//             jsonData,
//             `${safeTitle}_${suffix}.json`
//         );
//         return;
//     }

//     // EXPORT : format sélectionné
//     switch (exportFormat) {

//         case "json":
//             downloadPlannerJSON(
//                 jsonData,
//                 `${safeTitle}_${suffix}.json`
//             );
//             break;

//         case "txt":
//             downloadPlannerTXT(
//                 jsonData,
//                 `${safeTitle}_${suffix}.txt`
//             );
//             break;

//         case "csv":
//             downloadPlannerCSV(
//                 jsonData,
//                 `${safeTitle}_${suffix}.csv`
//             );
//             break;

//         case "pdf":

//         downloadPlannerPDF(
//             selectedList,
//             `${safeTitle}_${suffix}.pdf`
//         );

//     break;
//     }
// }


function handleExport() {

    if (!selectedList) return;

    const purpose = action === "send"
        ? "clone"
        : "backup";

    const jsonData = serializePlanner(
        selectedList,
        purpose,
        action === "send"
            ? (exactCopy ? "exact" : "fresh")
            : null
    );

    const safeTitle = selectedList.title
        .trim()
        .replace(/[^a-z0-9-_]/gi, "_");

    const suffix = action === "send"
        ? (exactCopy ? "exact" : "fresh")
        : "backup";

    // SEND : toujours JSON
    if (action === "send") {

        downloadPlannerJSON(
            jsonData,
            `${safeTitle}_${suffix}.json`
        );

        return;
    }

    // EXPORT : format sélectionné
    switch (exportFormat) {

        case "json":
            downloadPlannerJSON(
                jsonData,
                `${safeTitle}_${suffix}.json`
            );
            break;

        case "txt":
            downloadPlannerTXT(
                jsonData,
                `${safeTitle}_${suffix}.txt`
            );
            break;

        case "csv":
            downloadPlannerCSV(
                jsonData,
                `${safeTitle}_${suffix}.csv`
            );
            break;

        case "pdf":
            downloadPlannerPDF(
                selectedList,
                `${safeTitle}_${suffix}.pdf`
            );
            break;
    }
}



async function handleFileImport(file: File) {

    setSelectedFile(file);
    setImportedPlanner(null);
    setImportError("");

    try {
        if (!file.name.toLowerCase().endsWith(".json")) {
            throw new Error("Please select a JSON file.");
        }

        const content = await file.text();

        const planner = parsePeerlyPlannerJSON(content);

        setImportedPlanner(planner);

    } catch (error) {
        setImportError(
            error instanceof Error
                ? error.message
                : "Could not read this file."
        );
    }
}

    return (
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
            onClick={onClose}
        >
            <div
                className="bg-base-100 w-full max-w-lg rounded-xl shadow-xl p-6 flex flex-col gap-5"
                onClick={e => e.stopPropagation()}
            >

                {/* Header */}
                <div className="flex items-center justify-between">

                    <div className="flex items-center gap-3">

                        {action === "import" && <Upload size={24} />}
                        {action === "export" && <Download size={24} />}
                        {action === "send" && <Send size={24} />}

                        <h2 className="text-2xl font-bold">
                            {getTitle()}
                        </h2>

                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        className="btn btn-ghost btn-sm btn-circle"
                    >
                        <X size={20} />
                    </button>

                </div>

                {/* IMPORT */}
                {action === "import" && (

                    <div className="flex flex-col gap-3">

                        <p className="text-sm opacity-70">
                            Select a file containing a planner you want to import.
                        </p>

                        <label className="border-2 border-dashed border-base-300 rounded-xl p-8 flex flex-col items-center gap-3 cursor-pointer hover:border-primary transition-colors">

                            <FileUp size={40} className="opacity-60" />

                            <span className="font-semibold">
                                Choose a file
                            </span>

                            <span className="text-sm opacity-60">
                                JSON, CSV or TXT
                            </span>

                            <input
                                type="file"
                                accept=".json,"
                                className="hidden"
                                onChange={e => {const file = e.target.files?.[0];
                                    if (file) {
                                        handleFileImport(file);
                                    }
                                }}
                            />

                        </label>

                        {selectedFile && (
                            <p className="text-sm text-center">
                                Selected: <strong>{selectedFile.name}</strong>
                            </p>
                        )}

                        {importError && (
                            <p className="text-sm text-red-500">
                                {importError}
                            </p>
                        )}

                        {importedPlanner && (
                            <div className="border border-green-500/40 rounded-lg p-4 flex flex-col gap-2">

                                <div className="flex items-center gap-2 text-green-500">
                                    <ListChecks size={20} />
                                    <strong>Valid Peerly planner</strong>
                                </div>

                                <p>
                                    <strong>Title:</strong>{" "}
                                    {importedPlanner.metadata.title}
                                </p>

                                <p>
                                    <strong>Type:</strong>{" "}
                                    {importedPlanner.metadata.type}
                                </p>

                                <p>
                                    <strong>Author:</strong>{" "}
                                    {importedPlanner.metadata.author}
                                </p>

                                <p>
                                    <strong>Tasks:</strong>{" "}
                                    {importedPlanner.tasks.length}
                                </p>

                                <p>
                                    <strong>Copy mode:</strong>{" "}
                                    {importedPlanner.copyMode ?? "Backup"}
                                </p>

                            </div>
                        )}

                    </div>

                )}

                {action === "send" && (
                    <label className="flex items-center gap-3 cursor-pointer p-2">
                        <input
                            type="checkbox"
                            className="checkbox checkbox-primary"
                            checked={exactCopy}
                            onChange={(e) => setExactCopy(e.target.checked)}
                        />

                        <span className="text-sm">
                            Exact copy (keep task statuses and positions)
                        </span>
                    </label>
                )}
                {/* EXPORT AND SEND */}
                {(action === "export" || action === "send") && (

                    <div className="flex flex-col gap-3">

                        <p className="text-sm opacity-70">
                            Select the planner you want to {
                                action === "export" ? "export." : "send."
                            }
                        </p>

                        {action === "export" && (

    <div className="flex flex-col gap-2">

        <p className="font-semibold text-sm">
            Export format
        </p>

        <div className="grid grid-cols-2 gap-2">

            {(["json", "txt", "csv", "pdf"] as ExportFormat[]).map(format => (

                <button
                    key={format}
                    type="button"
                    onClick={() => setExportFormat(format)}
                    className={`p-3 rounded-lg border font-semibold uppercase transition-colors ${
                        exportFormat === format
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-base-300 hover:bg-base-200"
                    }`}
                >
                    {format}

                </button>

            ))}

        </div>

    </div>

)}

                        {lists.length === 0 ? (

                            <p className="text-center opacity-60 py-6">
                                You don't have any planner yet.
                            </p>

                        ) : (

                            <div className="flex flex-col gap-2 max-h-[300px] overflow-y-auto">

                                {lists.map(list => (

                                    <button
                                        key={list.id}
                                        type="button"
                                        onClick={() =>
                                            setSelectedListId(list.id)
                                        }
                                        className={`flex items-center gap-3 p-3 rounded-lg border transition-colors text-left ${
                                            selectedListId === list.id
                                                ? "border-primary bg-primary/10"
                                                : "border-base-300 hover:bg-base-200"
                                        }`}
                                    >

                                        {getIcon(list.type)}

                                        <div className="flex flex-col flex-1 min-w-0">

                                            <span className="font-semibold truncate">
                                                {list.title}
                                            </span>

                                            <span className="text-xs opacity-60">
                                                {list.type}
                                            </span>

                                        </div>

                                        {selectedListId === list.id && (
                                            <span className="text-primary font-bold">
                                                ✓
                                            </span>
                                        )}

                                    </button>

                                ))}

                                {(action === "export" || action === "send") && (

                                <button
                                    type="button"
                                    className="btn btn-primary w-full"
                                    disabled={!selectedList}
                                    onClick={handleExport}
                                >

                                    {action === "export" ? (
                                        <>
                                            <Download size={18} />
                                            Download {exportFormat.toUpperCase()}
                                        </>
                                    ) : (
                                        <>
                                            <Send size={18} />
                                            Download planner to send
                                        </>
                                    )}

                                </button>

                            )}

                            </div>

                        )}

                        {selectedList && (
                            <p className="text-sm opacity-70">
                                Selected planner: <strong>{selectedList.title}</strong>
                            </p>
                        )}

                    </div>

                )}

            </div>
        </div>
    );
}

export default ImportExportModal;

{/* <ImportExportModal
    lists={userList}
    action={plannerAction}
    onClose={() => setPlannerAction(null)}
/> */}