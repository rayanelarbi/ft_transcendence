
import { useTranslation } from "react-i18next";
import Conf from "../config";
import { authenticatedFetch } from "../utils/authenticatedFetch";
import { postPlannerChange, runPlannerBatch } from "../services/plannerBatch";
import { useId, useState, useEffect } from "react";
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
type ImportEntry = { file: File } & ({ planner: PeerlyPlannerFile } | { error: string });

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

    const [importFiles, setImportFiles] = useState<ImportEntry[]>([]);
    const [isReadingFiles, setIsReadingFiles] = useState(false);
    const [importResult, setImportResult] = useState<{ succeeded: number; failed: number } | null>(null);

    const [exactCopy, setExactCopy] = useState(true);

    const [importError, setImportError] = useState("");

    const [exportFormat, setExportFormat] =
        useState<ExportFormat>("json");

    const selectedList = lists.find(
        list => list.id === selectedListId
    );

    const [recipientUsername, setRecipientUsername] = useState("");
    const recipientInputId = useId();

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

            if (response.status === 201) {
                onClose();
                return;
            }

            const result = await response.json();
            if (response.status === 200 && result?.status === "recipient_not_found") {
                setImportError(t("ImportExport.errors.recipientNotFound"));
                return;
            }
            setImportError(
                !response.ok && typeof result?.message === "string"
                    ? result.message
                    : t("ImportExport.errors.sendFailed")
            );
        } catch {
            setImportError(t("ImportExport.errors.sendFailed"));
        } finally {

            setIsImporting(false);

        }
    }

    // ------------------------------------
    // READ IMPORT FILE
    // ------------------------------------

    async function handleFileImport(files: File[]) {
        if (!files.length) return;
        setIsReadingFiles(true);
        setImportResult(null);
        setImportFiles([]);
        try {
            const entries = await Promise.all(files.map(async (file): Promise<ImportEntry> => {
                const extension = file.name.split(".").pop()?.toLowerCase();
                if (extension !== "json" && extension !== "csv") {
                    return { file, error: "ImportExport.errors.unsupportedFormat" };
                }
                try {
                    const content = await file.text();
                    const planner = extension === "json"
                        ? parsePeerlyPlannerJSON(content)
                        : parsePeerlyPlannerCSV(content, file.name);
                    return { file, planner };
                } catch {
                    return { file, error: "ImportExport.errors.readFailed" };
                }
            }));
            setImportFiles(entries);
        } finally {
            setIsReadingFiles(false);
        }
    }

    async function handleImport() {
        const ready = importFiles.filter(entry => "planner" in entry);
        if (!ready.length || isImporting) return;
        setIsImporting(true);
        try {
            const result = await runPlannerBatch(ready, ({ planner }) => postPlannerChange("importPlanner", { planner }));
            const succeeded = new Set(result.succeeded);
            setImportFiles(current => current.filter(entry => !("planner" in entry && succeeded.has(entry))));
            setImportResult({ succeeded: succeeded.size, failed: result.failed.length });
            if (succeeded.size > 0) await onImported();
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
            onClick={isImporting ? undefined : onClose}
        >
            <div
                className="flex max-h-[85dvh] w-full min-w-0 max-w-lg flex-col gap-5 overflow-y-auto rounded-xl bg-base-100 p-4 shadow-xl sm:p-6"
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
                        disabled={isImporting}
                        className="btn btn-ghost btn-sm btn-circle"
                        aria-label={t("ImportExport.common.close")}
                    >
                        <X size={20} />
                    </button>

                </div>

                {/* IMPORT */}
                {action === "import" && (
                    <div className="flex flex-col gap-3">
                        <p className="text-sm opacity-70">{t("planner.bulk.importDescription")}</p>
                        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-base-300 p-4 text-center focus-within:border-primary hover:border-primary">
                            <FileUp size={28} aria-hidden="true" />
                            <span className="font-semibold">{t("planner.bulk.chooseFiles")}</span>
                            <span className="text-sm opacity-60">{t("ImportExport.import.fileTypes")}</span>
                            <input
                                type="file"
                                name="plannerFiles"
                                multiple
                                accept=".json,.csv,application/json,text/csv"
                                className="sr-only"
                                disabled={isReadingFiles || isImporting}
                                onChange={event => {
                                    void handleFileImport(Array.from(event.target.files ?? []));
                                    event.target.value = "";
                                }}
                            />
                        </label>
                        {isReadingFiles && <span className="loading loading-spinner loading-sm" />}
                        {importResult && (
                            <p role="status" className={importResult.failed ? "text-warning" : "text-success"}>
                                {t("planner.bulk.result", importResult)}
                            </p>
                        )}
                        {importFiles.length > 0 && (
                            <ul className="max-h-60 space-y-2 overflow-y-auto">
                                {importFiles.map((entry, index) => (
                                    <li key={index} className="rounded-lg border border-base-content/10 p-3 text-sm wrap-anywhere">
                                        <p className="font-semibold">{entry.file.name}</p>
                                        {"error" in entry ? (
                                            <p className="text-error">{t(entry.error)}</p>
                                        ) : (
                                            <p className="text-base-content/60">
                                                {entry.planner.metadata.title} · {t("planner.landing.tasks", { count: entry.planner.tasks.length })}
                                            </p>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        )}
                        {importFiles.some(entry => "planner" in entry) && (
                            <button type="button" className="btn btn-primary w-full" onClick={handleImport} disabled={isImporting || isReadingFiles}>
                                {t(isImporting ? "ImportExport.import.importing" : importResult?.failed ? "planner.bulk.retry" : "planner.bulk.importFiles")}
                            </button>
                        )}
                    </div>
                )}

                {/* SEND OPTIONS */}

                {(action === "send" || action === "invite") && (

                    <div className="flex flex-col gap-4">

                        {/* FRIEND SEARCH */}

                        <div className="flex flex-col gap-2">

                            <label htmlFor={recipientInputId} className="font-semibold text-sm">
                                {t("ImportExport.send.recipientUsername")}
                            </label>

                            <div className="relative">

                                <Search
                                    size={18}
                                    className="absolute left-3 top-1/2 -translate-y-1/2 opacity-50"
                                />

                                <input
                                    id={recipientInputId}
                                    name="recipientUsername"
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

                            <p role="alert" className="text-sm text-error">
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
