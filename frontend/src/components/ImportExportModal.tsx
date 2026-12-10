
import Conf from "../config";
import { authenticatedFetch } from "../utils/authenticatedFetch";
import { useState, useEffect } from "react";
import { Search, Users, Check } from "lucide-react";

import {
    getFriends,
    type AcceptedFriendship
} from "../services/friendApi";

import {
    X,
    Download,
    Upload,
    Send,
    ListChecks,
    Kanban,
    CalendarDays,
    FileUp,
    UserPlus
} from "lucide-react";

import {
    serializePlanner,
    downloadPlannerJSON,
    downloadPlannerTXT,
    downloadPlannerCSV,
    parsePeerlyPlannerJSON,
    parsePeerlyPlannerCSV,
    type PlannerToExport,
    type PeerlyPlannerFile
} from "../utils/plannerSerializer";

import { downloadPlannerPDF } from "../utils/plannerPdf";

type ExportFormat = "json" | "txt" | "csv" | "pdf";

type PlannerList = PlannerToExport & {
    id: number;
};

type ImportExportModalProps = {
    lists: PlannerList[];
    action: "import" | "export" | "send" | "invite" | null;
    onClose: () => void;
    onImported: () => Promise<void>;
};

function ImportExportModal({
    lists,
    action,
    onClose,
    onImported
}: ImportExportModalProps) {

    const [isImporting, setIsImporting] = useState(false);
    const [selectedListId, setSelectedListId] =
        useState<number | null>(null);
    const [selectedFile, setSelectedFile] =
        useState<File | null>(null);
    const [exactCopy, setExactCopy] =
        useState(true);
    const [importedPlanner, setImportedPlanner] =
        useState<PeerlyPlannerFile | null>(null);
    const [importError, setImportError] =
        useState("");
    const [exportFormat, setExportFormat] =
        useState<ExportFormat>("json");
    const selectedList = lists.find(
        list => list.id === selectedListId
    );
    const [recipientUsername, setRecipientUsername] = useState("");
    const [friends, setFriends] = useState<AcceptedFriendship[]>([]);
    const [friendsLoading, setFriendsLoading] = useState(false);
    const [selectedFriendId, setSelectedFriendId] = useState<number | null>(null);

    useEffect(() => {
        if (action !== "send" && action !== "invite") return;
        let cancelled = false;
        async function loadFriends() {
            setFriendsLoading(true);
            try {
                const response = await getFriends();
                if (!cancelled) {
                    setFriends(response.friends);
                }
            } catch (error) {
                // console.error("Could not load friends:", error);
                alert("Could not load friends.")
            } finally {
                if (!cancelled) {
                    setFriendsLoading(false);
                }
            }
        }
        void loadFriends();
        return () => {
            cancelled = true;
        };
    }, [action]);


    const filteredFriends = friends.filter(friend =>
        friend.user.username
            .toLowerCase()
            .includes(recipientUsername.trim().toLowerCase())
    );

    function selectFriend(friend: AcceptedFriendship) {
        setRecipientUsername(friend.user.username);
        setSelectedFriendId(friend.user.id);
        setImportError("");

    }
    // ------------------------------------
    // TITLE
    // ------------------------------------

    function getTitle() {
        switch (action) {
            case "import":
                return "Import a planner";
            case "export":
                return "Export a planner";
            case "send":
                return "Send a planner";
            case "invite":
                return "Invite to list";
            default:
                return "Planner";
        }
    }

    // ------------------------------------
    // ICON
    // ------------------------------------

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

    // ------------------------------------
    // EXPORT
    // ------------------------------------

    function handleExport() {

        if (!selectedList) return;
            console.log("EXPORT SELECTED LIST:", selectedList);
            console.log("EXPORT LIST TYPE:", selectedList.type);
            console.log("EXPORT FULL TASKS:", selectedList.fullTasks);
            console.log("EXPORT TASK COUNT:", selectedList.fullTasks?.length);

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

        if (action === "send") {

            downloadPlannerJSON(
                jsonData,
                `${safeTitle}_${suffix}.json`
            );

            return;
        }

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
        onClose();
    }

    async function handleSend() {

    if (!selectedList || isImporting) return;

    if (!recipientUsername.trim()) {
        setImportError("Please enter a recipient username.");
        return;
    }

    setIsImporting(true);
    setImportError("");

    try {

        const planner = serializePlanner(
            selectedList,
            "clone",
            exactCopy ? "exact" : "fresh"
        );

        const response = await authenticatedFetch(
            `${Conf.BACKEND_URL}/planner/sendPlanner`,
            {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    recipientUsername: recipientUsername.trim(),
                    planner: planner
                })
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.message || "Could not send planner."
            );
        }

        // Successful send
        onClose();

    } catch (error) {

        console.error("Send planner error:", error);

        setImportError(
            error instanceof Error
                ? error.message
                : "Could not send planner."
        );

    } finally {

        setIsImporting(false);

    }
}
    // ------------------------------------
    // READ IMPORT FILE
    // ------------------------------------

    async function handleFileImport(file: File) {

        setSelectedFile(file);
        setImportedPlanner(null);
        setImportError("");

        try {

            const extension = file.name
                .split(".")
                .pop()
                ?.toLowerCase();

            const content = await file.text();

            let planner: PeerlyPlannerFile;

            if (extension === "json") {

                planner = parsePeerlyPlannerJSON(content);

            } else if (extension === "csv") {

                planner = parsePeerlyPlannerCSV(
                    content,
                    file.name
                );

            } else {

                throw new Error(
                    "Unsupported file format. Please select a JSON or CSV file."
                );
            }

            setImportedPlanner(planner);

        } catch (error) {

            setImportError(
                error instanceof Error
                    ? error.message
                    : "Could not read this file."
            );
        }
    }

    // ------------------------------------
    // IMPORT TO BACKEND
    // ------------------------------------

    async function handleImport() {

        if (!importedPlanner || isImporting) return;

        setIsImporting(true);
        setImportError("");

        try {

            const response = await authenticatedFetch(
                `${Conf.BACKEND_URL}/planner/importPlanner`,
                {
                    method: "POST",
                    credentials: "include",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        planner: importedPlanner
                    })
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.message || "Import failed."
                );
            }

            await onImported();

            onClose();

        } catch (error) {

            console.error("Import error:", error);

            setImportError(
                error instanceof Error
                    ? error.message
                    : "Could not import planner."
            );

        } finally {

            setIsImporting(false);
        }
    }


    //////// invite to List: 
        async function handleInvite() {
            if (!selectedList || isImporting) return;
            if (!recipientUsername.trim()) {
                setImportError("Please enter a username.");
                return;
            }

            setIsImporting(true);
            setImportError("");

            try {

                const response = await authenticatedFetch(
                    `${Conf.BACKEND_URL}/planner/invite`,
                    {
                        method: "POST",
                        credentials: "include",
                        headers: {
                            "Content-Type": "application/json"
                        },
                        body: JSON.stringify({
                            id: selectedList.id,
                            invited: recipientUsername.trim()
                        })
                    }
                );

                if (response.status === 404) {
                    alert("List or user doesn't seem to exist.");
                }

                if (response.status === 403) {
                    alert("You don't have permission to invite someone to this list.");
                }

                if (!response.ok) {
                    alert("Could not invite user. Please try again.");
                }

                onClose();
            } catch (error) {
                // console.error("Invite error:", error);
                alert("Could not invite user. Please try again.");
                setImportError(
                    error instanceof Error
                        ? error.message
                        : "Could not invite user."
                );
            } finally {
                setIsImporting(false);
            }
        }

    // ------------------------------------
    // RENDER
    // ------------------------------------


    return (
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
            onClick={onClose}
        >
            <div
                className="bg-base-100 w-full max-w-lg rounded-xl shadow-xl p-6 flex flex-col gap-5"
                onClick={e => e.stopPropagation()}
            >

                {/* HEADER */}

                <div className="flex items-center justify-between">

                    <div className="flex items-center gap-3">

                        {action === "import" && <Upload size={24} />}
                        {action === "export" && <Download size={24} />}
                        {action === "send" && <Send size={24} />}
                        {action === "invite" && <UserPlus size={24} />}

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
                            Select a JSON or CSV file containing a planner you want to import.
                        </p>

                        <label className="border-2 border-dashed border-base-300 rounded-xl p-8 flex flex-col items-center gap-3 cursor-pointer hover:border-primary transition-colors">

                            <FileUp size={40} className="opacity-60" />

                            <span className="font-semibold">
                                Choose a file
                            </span>

                            <span className="text-sm opacity-60">
                                Peerly JSON or CSV file
                            </span>

                            <input
                                type="file"
                                accept=".json,.csv,application/json,text/csv"
                                className="hidden"
                                onChange={e => {
                                    const file = e.target.files?.[0];

                                    if (file) {
                                        handleFileImport(file);
                                    }

                                    e.target.value = "";
                                }}
                            />

                        </label>

                        {selectedFile && (
                            <p className="text-sm text-center">
                                Selected:{" "}
                                <strong>{selectedFile.name}</strong>
                            </p>
                        )}

                        {importError && (
                            <p className="text-sm text-red-500">
                                {importError}
                            </p>
                        )}

                        {/* IMPORT PREVIEW */}

                        {importedPlanner && (

                            <div className="border border-green-500/40 rounded-lg p-4 flex flex-col gap-2">

                                <div className="flex items-center gap-2 text-green-500">
                                    <ListChecks size={20} />

                                    <strong>
                                        Valid Peerly planner
                                    </strong>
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

                        {/* IMPORT BUTTON */}

                        {importedPlanner && (

                            <button
                                type="button"
                                className="btn btn-primary w-full"
                                onClick={handleImport}
                                disabled={isImporting}
                            >
                                {isImporting
                                    ? "Importing..."
                                    : "Import planner"}
                            </button>

                        )}

                    </div>
                )}

                
                {/* SEND OPTIONS */}

                {(action === "send" || action === "invite") && (
                    <div className="flex flex-col gap-4">

                        {/* FRIEND SEARCH */}

                        
{/* FRIEND SEARCH */}

<div className="flex flex-col gap-2">

    <label className="font-semibold text-sm">
        Recipient username
    </label>

    <div className="relative">

        <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 opacity-50"
        />

        <input
            type="text"
            className="input input-bordered w-full pl-10"
            placeholder="Search friends or enter a username..."
            value={recipientUsername}
            onChange={e => {
                setRecipientUsername(e.target.value);
                setSelectedFriendId(null);
                setImportError("");
            }}
            autoComplete="off"
        />

    </div>
                            {/* FRIEND SUGGESTIONS */}

                            {recipientUsername.trim() && (

                                <div className="border border-base-300 rounded-lg max-h-40 overflow-y-auto">

                                    {friendsLoading ? (

                                        <div className="flex justify-center p-4">
                                            <span className="loading loading-spinner loading-md text-primary" />
                                        </div>

                                    ) : filteredFriends.length > 0 ? (

                                        filteredFriends.map(friend => (

                                            <button
                                                key={friend.id}
                                                type="button"
                                                onClick={() => selectFriend(friend)}
                                                className={`w-full flex items-center justify-between p-3 hover:bg-base-200 transition-colors ${
                                                    selectedFriendId === friend.user.id
                                                        ? "bg-primary/10"
                                                        : ""
                                                }`}
                                            >

                                                <div className="flex items-center gap-3">

                                                    <Users size={18} className="opacity-60" />

                                                    <span className="font-medium">
                                                        {friend.user.username}
                                                    </span>

                                                </div>

                                                {selectedFriendId === friend.user.id && (
                                                    <Check size={18} className="text-primary" />
                                                )}

                                            </button>

                                        ))

                                    ) : (

                                        <div className="p-3 text-sm opacity-60">
                                            No friend found. You can still send to this username.
                                        </div>

                                    )}

                                </div>

                            )}

                            {selectedFriendId !== null && (
                                <p className="text-sm text-success flex items-center gap-2">
                                    <Check size={16} />
                                    Friend selected: {recipientUsername}
                                </p>
                            )}

                        </div>
                        {importError && (
                            <p className="text-sm text-red-500">
                                {importError}
                            </p>
                        )}

                        {/* COPY MODE */}

                        {action === "send" && (

                            <div className="flex flex-col gap-3">

                                <p className="font-semibold text-sm">
                                    Copy mode
                                </p>

                                <label className="flex items-start gap-3 cursor-pointer">

                                    <input
                                        type="radio"
                                        name="copyMode"
                                        className="radio radio-primary"
                                        checked={exactCopy}
                                        onChange={() => setExactCopy(true)}
                                    />

                                    <div>
                                        <p className="font-semibold">
                                            Deep Copy
                                        </p>

                                        <p className="text-xs opacity-60">
                                            Keep task statuses, descriptions,
                                            positions and Kanban columns.
                                        </p>
                                    </div>

                                </label>

                                <label className="flex items-start gap-3 cursor-pointer">

                                    <input
                                        type="radio"
                                        name="copyMode"
                                        className="radio radio-primary"
                                        checked={!exactCopy}
                                        onChange={() => setExactCopy(false)}
                                    />

                                    <div>
                                        <p className="font-semibold">
                                            Fresh Copy
                                        </p>

                                        <p className="text-xs opacity-60">
                                            Keep all tasks but reset their statuses
                                            and positions.
                                        </p>
                                    </div>

                                </label>

                            </div>

                        )}

                    </div>
                )}


                {/* EXPORT AND SEND */}

                {(action === "export" || action === "send" || action === "invite") && (

                    <div className="flex flex-col gap-3">

                        <p className="text-sm opacity-70">
                            Select the planner you want to{" "}
                            {action === "export"
                                ? "export."
                                : action === "send"
                                    ? "send."
                                    : "invite someone to."}
                        </p>

                        {/* EXPORT FORMAT */}

                        {action === "export" && (

                            <div className="flex flex-col gap-2">

                                <p className="font-semibold text-sm">
                                    Export format
                                </p>

                                <div className="grid grid-cols-2 gap-2">

                                    {(
                                        ["json", "txt", "csv", "pdf"] as ExportFormat[]
                                    ).map(format => (

                                        <button
                                            key={format}
                                            type="button"
                                            onClick={() =>
                                                setExportFormat(format)
                                            }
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

                        {/* PLANNER LIST */}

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

                            </div>

                        )}

                        {/* DOWNLOAD BUTTON */}

                        {lists.length > 0 && (

                        <button
                            type="button"
                            className="btn btn-primary w-full"
                            disabled={
                                !selectedList ||
                                isImporting ||
                                ((action === "send" || action === "invite") &&
                                    !recipientUsername.trim())
                            }
                            onClick={
                                action === "send"
                                    ? handleSend
                                    : action === "invite"
                                        ? handleInvite
                                        : handleExport
                            }
                        >

                            {action === "export" ? (
                                <>
                                    <Download size={18} />
                                    Download {exportFormat.toUpperCase()}
                                </>
                            ) : action === "send" ? (
                                <>
                                    <Send size={18} />
                                    {isImporting ? "Sending..." : "Send planner"}
                                </>
                            ) : (
                                <>
                                    <UserPlus size={18} />
                                    {isImporting ? "Inviting..." : "Invite to list"}
                                </>
                            )}

                        </button>

                        )}

                        {selectedList && (

                            <p className="text-sm opacity-70">
                                Selected planner:{" "}
                                <strong>{selectedList.title}</strong>
                            </p>

                        )}

                    </div>

                )}

            </div>
        </div>
    );
}

export default ImportExportModal;
