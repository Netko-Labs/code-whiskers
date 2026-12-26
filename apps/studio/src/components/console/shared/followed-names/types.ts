/** A repository or an organization with the id it keeps through every name. */
export type NamedPlace = { id: number; name: string }

export type NamedPlaces = { repositories: NamedPlace[]; organizations: NamedPlace[] }

/** Every name this tab has read, in lower case, with whose it was. */
export type KnownNames = Record<keyof NamedPlaces, Map<string, number>>

/** What the address has picked. */
export type PickedPlaces = { scope?: string; org?: string }
