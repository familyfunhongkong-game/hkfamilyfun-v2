export function safeEventCopyUrl(value:unknown):string|null;
export function notoEmojiFromUrl(value:unknown):string|null;
export function normalizeEventCopy(value:unknown):string;
export function eventCopyTokens(value:unknown):Array<{text:string;href?:string}>;
export function extractClipboardEventCopy(plain:string,html:string,doc:Document):{text:string;omittedImages:boolean};
