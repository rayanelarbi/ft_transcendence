
import { X } from "lucide-react";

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

    // No toggle when left out: lists have no private/public switch on the server yet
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

    function formatDate(date: string) {
        if (!date) return "Unknown";
        return new Date(date).toLocaleString("fr-FR");
    }

    // Récupérer tous les utilisateurs uniques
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
                    List permissions: {listId}
                </h2>

                <button
                    type="button"
                    onClick={onClose}
                    className="p-2 rounded-lg hover:bg-gray-500/20 transition-colors"
                    title="Close"
                >
                    <X size={20} />
                </button>

            </div>

            {/* LIST INFORMATION */}
            <div className="flex flex-col gap-3 mb-5">

                <div>
                    <p className="text-sm text-gray-500">
                        List name
                    </p>
                    <p className="font-semibold">
                        {title}
                    </p>
                </div>

                <div>
                    <p className="text-sm text-gray-500">
                        Owner
                    </p>
                    <p className="font-semibold">
                        {owner}
                    </p>
                </div>

                <div className="grid grid-cols-2 gap-3">

                    <div>
                        <p className="text-sm text-gray-500">
                            Created at
                        </p>
                        <p className="text-sm font-medium">
                            {formatDate(createdAt)}
                        </p>
                    </div>

                    <div>
                        <p className="text-sm text-gray-500">
                            Last modified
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
                            Private list
                        </p>

                        <p className="text-xs text-gray-500">
                            Restrict access to authorized people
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
                        aria-label="Private list"
                    />

                </div>
                )}

            </div>

            <div className="border-t border-gray-300 my-4" />

            {/* AUTHORIZED PEOPLE */}
            <h3 className="font-semibold mb-3">
                Authorized people
            </h3>

            {/* COLUMN HEADERS */}
            <div className="grid grid-cols-[1fr_65px_75px] gap-2 mb-2 px-2">

                <span className="text-xs text-gray-500">
                    User
                </span>

                <span className="text-xs text-gray-500 text-center">
                    Read
                </span>

                <span className="text-xs text-gray-500 text-center">
                    Modify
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
                                ID: {user.id}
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
                            className={`checkbox checkbox-primary ${isOwner || !canEdit ? "opacity-40 cursor-not-allowed": ""}`}
                                aria-label={`Read permission for ${user.username}`}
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
                            className={`checkbox checkbox-primary ${ isOwner || !canEdit ? "opacity-40 cursor-not-allowed" : ""}`}
                                aria-label={`Modify permission for ${user.username}`}
                        />

                        </div>

                    </div>
                );
                })}
                

                {authorizedUsers.length === 0 && (
                    <p className="text-sm text-gray-500 text-center py-4">
                        No authorized people.
                    </p>
                )}

            </div>

        </div>
    );
}

export default ListPermissions;
