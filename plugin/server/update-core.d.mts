export function treeDigest(root: string): Promise<string>;
export function run(command: string, args: string[], cwd?: string, timeout?: number): Promise<string>;
export function verifiedReceiptVersion(receipt: unknown, home: string): Promise<string | null>;
