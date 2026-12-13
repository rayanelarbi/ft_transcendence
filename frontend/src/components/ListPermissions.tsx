
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";

type AuthorizedUser = {
    id: number;
    username: string;
};

type ListPermissionsProps = {
    listId: number;
    title: string;
    owner: string;
    createdAt: string;
    updatedAt: string;
    isPrivate: boolean;
    ownerId: number;
    allowedToRead: AuthorizedUser[];
    allowedToModify: AuthorizedUser[];
    canEdit: boolean;

    onClose: () => void;

    onPermissionChange: (
        userId: number,
        permission: "allowedToRead" | "allowedToModify",
        checked: boolean
    ) => void;

    onPrivateChange?: (isPrivate: boolean) => void;
};

function ListPermissions({
    listId,
    title,
    owner,
    ownerId,
    createdAt,
    updatedAt,
    isPrivate,
    allowedToRead = [],
    allowedToModify = [],
    canEdit,
    onClose,
    onPermissionChange,
    onPrivateChange
}: ListPermissionsProps) {

    const { t } = useTranslation();

    function formatDate(date: string) {
        if (!date) return t("permissions.unknown");

        const parsedDate = new Date(date);

        if (isNaN(parsedDate.getTime())) {
            return t("permissions.unknown");
        }

        return parsedDate.toLocaleString();
    }

    // Get all unique authorized users
    const authorizedUsers = Array.from(
        new Map(
            [...allowedToRead, ...allowedToModify].map(
                user => [user.id, user]
            )
        ).values()
    );

    return (
        <div className="relative w-full max-w-md bg-base-100 border border-gray-300 rounded-xl shadow-xl p-5">

            {/* HEADER */}
            <div className="flex items-center justify-between mb-5">

                <h2 className="text-xl font-bold">
                    {t("permissions.listPermissions")}
                </h2>

                <p className="text-sm text-gray-500">
                    {t("permissions.id")}: {listId}
                </p>

                <button
                    type="button"
                    onClick={onClose}
                    className="p-2 rounded-lg hover:bg-gray-500/20 transition-colors"
                    title={t("permissions.close")}
                    aria-label={t("permissions.close")}
                >
                    <X size={20} />
                </button>

            </div>

            {/* LIST INFORMATION */}
            <div className="flex flex-col gap-3 mb-5">

                <div>
                    <p className="text-sm text-gray-500">
                        {t("permissions.listName")}
                    </p>
                    <p className="font-semibold">
                        {title}
                    </p>
                </div>

                <div>
                    <p className="text-sm text-gray-500">
                        {t("permissions.owner")}
                    </p>
                    <p className="font-semibold">
                        {owner}
                    </p>
                </div>

                <div className="grid grid-cols-2 gap-3">

                    <div>
                        <p className="text-sm text-gray-500">
                            {t("permissions.createdAt")}
                        </p>
                        <p className="text-sm font-medium">
                            {formatDate(createdAt)}
                        </p>
                    </div>

                    <div>
                        <p className="text-sm text-gray-500">
                            {t("permissions.lastModified")}
                        </p>
                        <p className="text-sm font-medium">
                            {formatDate(updatedAt)}
                        </p>
                    </div>

                </div>

                {/* PRIVATE LIST */}
                {onPrivateChange && (
                    <div className="flex items-center justify-between mt-2">

                        <div>
                            <p className="font-semibold text-sm">
                                {t("permissions.privateList")}
                            </p>

                            <p className="text-xs text-gray-500">
                                {t("permissions.restrictAccess")}
                            </p>
                        </div>

                        <input
                            type="checkbox"
                            checked={isPrivate}
                            disabled={!canEdit}
                            onChange={e =>
                                onPrivateChange(e.target.checked)
                            }
                            className="checkbox checkbox-primary"
                            aria-label={t("permissions.privateList")}
                        />

                    </div>
                )}

            </div>

            <div className="border-t border-gray-300 my-4" />

            {/* AUTHORIZED PEOPLE */}
            <h3 className="font-semibold mb-3">
                {t("permissions.authorizedPeople")}
            </h3>

            {/* COLUMN HEADERS */}
            <div className="grid grid-cols-[1fr_65px_75px] gap-2 mb-2 px-2">

                <span className="text-xs text-gray-500">
                    {t("permissions.user")}
                </span>

                <span className="text-xs text-gray-500 text-center">
                    {t("permissions.read")}
                </span>

                <span className="text-xs text-gray-500 text-center">
                    {t("permissions.modify")}
                </span>

            </div>

            {/* USERS LIST */}
            <div className="max-h-[180px] overflow-y-auto flex flex-col gap-2 pr-2">

                {authorizedUsers.map(user => {
                    const isOwner = user.id === ownerId;

                    return (
                        <div
                            key={user.id}
                            className="grid grid-cols-[1fr_65px_75px] gap-2 items-center p-2 rounded-lg hover:bg-gray-500/10"
                        >

                            {/* USERNAME + ID */}
                            <div className="flex flex-col min-w-0">

                                <span className="text-sm font-medium truncate">
                                    {user.username}
                                </span>

                                <span className="text-xs text-gray-500">
                                    {t("permissions.id")}: {user.id}
                                </span>

                            </div>

                            {/* READ */}
                            <div className="flex justify-center">

                                <input
                                    type="checkbox"
                                    checked={allowedToRead.some(u => u.id === user.id)}
                                    disabled={!isOwner && !canEdit}
                                    onChange={e =>
                                        onPermissionChange(
                                            user.id,
                                            "allowedToRead",
                                            e.target.checked
                                        )
                                    }
                                    className={`checkbox checkbox-primary ${
                                        isOwner || !canEdit
                                            ? "opacity-40 cursor-not-allowed"
                                            : ""
                                    }`}
                                    aria-label={t("permissions.readPermission", {
                                        username: user.username
                                    })}
                                />

                            </div>

                            {/* MODIFY */}
                            <div className="flex justify-center">

                                <input
                                    type="checkbox"
                                    checked={allowedToModify.some(u => u.id === user.id)}
                                    disabled={!isOwner && !canEdit}
                                    onChange={e =>
                                        onPermissionChange(
                                            user.id,
                                            "allowedToModify",
                                            e.target.checked
                                        )
                                    }
                                    className={`checkbox checkbox-primary ${
                                        isOwner || !canEdit
                                            ? "opacity-40 cursor-not-allowed"
                                            : ""
                                    }`}
                                    aria-label={t("permissions.modifyPermission", {
                                        username: user.username
                                    })}
                                />

                            </div>

                        </div>
                    );
                })}

                {authorizedUsers.length === 0 && (
                    <p className="text-sm text-gray-500 text-center py-4">
                        {t("permissions.noAuthorizedPeople")}
                    </p>
                )}

            </div>

        </div>
    );
}

export default ListPermissions;
