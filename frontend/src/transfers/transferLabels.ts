export const internalTransferId = /^(?:[0-9a-f]{32}|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i
export const readableTransferName = (value?: string | null) => value && !internalTransferId.test(value.trim()) ? value.trim() : ''
