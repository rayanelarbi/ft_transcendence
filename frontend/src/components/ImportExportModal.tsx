
import { useTranslation } from "react-i18next";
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

    const { t } = useTranslation();

    const [isImporting, setIsImporting] = useState(false);

    const [selectedListId, setSelectedListId] =
        useState<number | null>(null);

    const [selectedFile, setSelectedFile] =
        useState<File | null>(null);

    const [exactCopy, setExactCopy] = useState(true);

    const [importedPlanner, setImportedPlanner] =
        useState<PeerlyPlannerFile | null>(null);

    const [importError, setImportError] = useState("");

    const [exportFormat, setExportFormat] =
        useState<ExportFormat>("json");

    const selectedList = lists.find(
        list => list.id === selectedListId
    );

    const [recipientUsername, setRecipientUsername] = useState("");

    const [friends, setFriends] = useState<AcceptedFriendship[]>([]);

    const [friendsLoading, setFriendsLoading] = useState(false);

    const [selectedFriendId, setSelectedFriendId] =
        useState<number | null>(null);

    // ------------------------------------
    // LOAD FRIENDS
    // ------------------------------------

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

            } catch {

                alert(t("ImportExport.errors.loadFriends"));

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

    }, [action, t]);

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
                return t("ImportExport.title.import");

            case "export":
                return t("ImportExport.title.export");

            case "send":
                return t("ImportExport.title.send");

            case "invite":
                return t("ImportExport.title.invite");

            default:
                return t("ImportExport.title.default");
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
                    `${safeTitle}_${suffix}.pdf`,
                    t
                );

                break;
        }

        onClose();
    }

    // ------------------------------------
    // SEND PLANNER
    // ------------------------------------

    async function handleSend() {

        if (!selectedList || isImporting) return;

        if (!recipientUsername.trim()) {

            setImportError(
                t("ImportExport.errors.recipientRequired")
            );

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
                        planner
                    })
                }
            );

            const result = await response.json();

            if (!response.ok) {

                throw new Error(
                    result.message ||
                    t("ImportExport.errors.sendFailed")
                );
            }

            onClose();

        } catch (error) {

            console.error("Send planner error:", error);

            setImportError(
                error instanceof Error
                    ? error.message
                    : t("ImportExport.errors.sendFailed")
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
                    t("ImportExport.errors.unsupportedFormat")
                );
            }

            setImportedPlanner(planner);

        } catch (error) {

            setImportError(
                error instanceof Error
                    ? error.message
                    : t("ImportExport.errors.readFailed")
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
                    result.message ||
                    t("ImportExport.errors.importFailed")
                );
            }

            await onImported();

            onClose();

        } catch (error) {

            console.error("Import error:", error);

            setImportError(
                error instanceof Error
                    ? error.message
                    : t("ImportExport.errors.readFailed")
            );

        } finally {

            setIsImporting(false);

        }
    }

    // ------------------------------------
    // INVITE TO LIST
    // ------------------------------------

    async function handleInvite() {

        if (!selectedList || isImporting) return;

        if (!recipientUsername.trim()) {

            setImportError(
                t("ImportExport.errors.usernameRequired")
            );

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

                alert(t("ImportExport.errors.inviteNotFound"));
                return;
            }

            if (response.status === 403) {

                alert(t("ImportExport.errors.inviteForbidden"));
                return;
            }

            if (!response.ok) {

                alert(t("ImportExport.errors.inviteFailed"));
                return;
            }

            onClose();

        } catch (error) {

            alert(t("ImportExport.errors.inviteFailed"));

            setImportError(
                error instanceof Error
                    ? error.message
                    : t("ImportExport.errors.inviteFailed")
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
                        aria-label={t("ImportExport.common.close")}
                    >
                        <X size={20} />
                    </button>

                </div>

                {/* IMPORT */}

                {action === "import" && (

                    <div className="flex flex-col gap-3">

                        <p className="text-sm opacity-70">
                            {t("ImportExport.import.description")}
                        </p>

                        <label className="border-2 border-dashed border-base-300 rounded-xl p-8 flex flex-col items-center gap-3 cursor-pointer hover:border-primary transition-colors">

                            <FileUp size={40} className="opacity-60" />

                            <span className="font-semibold">
                                {t("ImportExport.import.chooseFile")}
                            </span>

                            <span className="text-sm opacity-60">
                                {t("ImportExport.import.fileTypes")}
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
                                {t("ImportExport.import.selected")}:{" "}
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
                                        {t("ImportExport.import.validPlanner")}
                                    </strong>

                                </div>

                                <p>
                                    <strong>
                                        {t("ImportExport.import.title")}:
                                    </strong>{" "}
                                    {importedPlanner.metadata.title}
                                </p>

                                <p>
                                    <strong>
                                        {t("ImportExport.import.type")}:
                                    </strong>{" "}
                                    {t(
                                        `ImportExport.plannerTypes.${importedPlanner.metadata.type}`,
                                        {
                                            defaultValue: importedPlanner.metadata.type
                                        }
                                    )}
                                </p>

                                <p>
                                    <strong>
                                        {t("ImportExport.import.author")}:
                                    </strong>{" "}
                                    {importedPlanner.metadata.author}
                                </p>

                                <p>
                                    <strong>
                                        {t("ImportExport.import.tasks")}:
                                    </strong>{" "}
                                    {importedPlanner.tasks.length}
                                </p>

                                <p>
                                    <strong>
                                        {t("ImportExport.import.copyMode")}:
                                    </strong>{" "}
                                    {importedPlanner.copyMode
                                        ? t(
                                            `ImportExport.copyModes.${importedPlanner.copyMode}`,
                                            {
                                                defaultValue: importedPlanner.copyMode
                                            }
                                        )
                                        : t("ImportExport.import.backup")}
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
                                    ? t("ImportExport.import.importing")
                                    : t("ImportExport.import.importPlanner")}

                            </button>

                        )}

                    </div>

                )}

                {/* SEND OPTIONS */}

                {(action === "send" || action === "invite") && (

                    <div className="flex flex-col gap-4">

                        {/* FRIEND SEARCH */}

                        <div className="flex flex-col gap-2">

                            <label className="font-semibold text-sm">
                                {t("ImportExport.send.recipientUsername")}
                            </label>

                            <div className="relative">

                                <Search
                                    size={18}
                                    className="absolute left-3 top-1/2 -translate-y-1/2 opacity-50"
                                />

                                <input
                                    type="text"
                                    className="input input-bordered w-full pl-10"
                                    placeholder={t("ImportExport.send.searchPlaceholder")}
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

                                            <span
                                                className="loading loading-spinner loading-md text-primary"
                                                aria-label={t("ImportExport.send.loadingFriends")}
                                            />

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

                                                    <Users
                                                        size={18}
                                                        className="opacity-60"
                                                    />

                                                    <span className="font-medium">
                                                        {friend.user.username}
                                                    </span>

                                                </div>

                                                {selectedFriendId === friend.user.id && (
                                                    <Check
                                                        size={18}
                                                        className="text-primary"
                                                    />
                                                )}

                                            </button>

                                        ))

                                    ) : (

                                        <div className="p-3 text-sm opacity-60">
                                            {t("ImportExport.send.noFriendFound")}
                                        </div>

                                    )}

                                </div>

                            )}

                            {selectedFriendId !== null && (

                                <p className="text-sm text-success flex items-center gap-2">

                                    <Check size={16} />

                                    {t("ImportExport.send.friendSelected", {
                                        username: recipientUsername
                                    })}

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
                                    {t("ImportExport.send.copyMode")}
                                </p>

                                {/* DEEP COPY */}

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
                                            {t("ImportExport.send.deepCopy")}
                                        </p>

                                        <p className="text-xs opacity-60">
                                            {t("ImportExport.send.deepCopyDescription")}
                                        </p>

                                    </div>

                                </label>

                                {/* FRESH COPY */}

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
                                            {t("ImportExport.send.freshCopy")}
                                        </p>

                                        <p className="text-xs opacity-60">
                                            {t("ImportExport.send.freshCopyDescription")}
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
                            {t(
                                action === "export"
                                    ? "ImportExport.planner.selectExport"
                                    : action === "send"
                                        ? "ImportExport.planner.selectSend"
                                        : "ImportExport.planner.selectInvite"
                            )}
                        </p>

                        {/* EXPORT FORMAT */}

                        {action === "export" && (

                            <div className="flex flex-col gap-2">

                                <p className="font-semibold text-sm">
                                    {t("ImportExport.export.format")}
                                </p>

                                <div className="grid grid-cols-2 gap-2">

                                    {(
                                        ["json", "txt", "csv", "pdf"] as ExportFormat[]
                                    ).map(format => (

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

                        {/* PLANNER LIST */}

                        {lists.length === 0 ? (

                            <p className="text-center opacity-60 py-6">
                                {t("ImportExport.planner.empty")}
                            </p>

                        ) : (

                            <div className="flex flex-col gap-2 max-h-[300px] overflow-y-auto">

                                {lists.map(list => (

                                    <button
                                        key={list.id}
                                        type="button"
                                        onClick={() => setSelectedListId(list.id)}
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
                                                {t(
                                                    `ImportExport.plannerTypes.${list.type}`,
                                                    {
                                                        defaultValue: list.type
                                                    }
                                                )}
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

                        {/* ACTION BUTTON */}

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

                                        {t("ImportExport.export.download", {
                                            format: exportFormat.toUpperCase()
                                        })}
                                    </>

                                ) : action === "send" ? (

                                    <>
                                        <Send size={18} />

                                        {isImporting
                                            ? t("ImportExport.send.sending")
                                            : t("ImportExport.send.sendPlanner")}
                                    </>

                                ) : (

                                    <>
                                        <UserPlus size={18} />

                                        {isImporting
                                            ? t("ImportExport.invite.inviting")
                                            : t("ImportExport.invite.inviteToList")}
                                    </>

                                )}

                            </button>

                        )}

                        {/* SELECTED PLANNER */}

                        {selectedList && (

                            <p className="text-sm opacity-70">

                                {t("ImportExport.planner.selected")}:{" "}

                                <strong>
                                    {selectedList.title}
                                </strong>

                            </p>

                        )}

                    </div>

                )}

            </div>
        </div>
    );
}

export default ImportExportModal;
