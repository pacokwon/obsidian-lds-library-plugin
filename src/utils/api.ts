import { requestUrl } from "obsidian";
import { AvailableLanguage } from "@/lang";
import { ParsedURL } from "./url";

export const BASE_URL = "https://www.churchofjesuschrist.org";

function contentUrl(path: string, language: AvailableLanguage) {
    const uri = `${path}?lang=${language}`;
    return `${BASE_URL}/study/api/data/related-document?uri=${encodeURIComponent(uri)}`;
}

export function makeResourceUrl(url: ParsedURL) {
    return contentUrl(`/${url.kind}${url.resourcePath}`, url.language);
}

export function expandResourceUrl(
    path: string,
    language: AvailableLanguage = "eng",
) {
    return contentUrl(path, language);
}

export function getHymnIndexUrl(lang: AvailableLanguage = "eng") {
    return contentUrl("/manual/hymns", lang);
}

export function getConferenceTalkListUrl(
    year: number,
    month: 4 | 10,
    lang: AvailableLanguage = "eng",
) {
    const paddedMonth = month === 4 ? "04" : "10";
    return contentUrl(`/general-conference/${year}/${paddedMonth}`, lang);
}

export interface ContentDocument {
    /** Title of the document, e.g. "1 Nephi 3" or a talk's title. */
    headline: string;
    /** The document's HTML, without the stylesheet links the site prepends. */
    body: string;
}

/** Fetch a URL built by one of the functions above and unwrap its document. */
export async function fetchContent(url: string): Promise<ContentDocument> {
    const response = await requestUrl({ url, method: "GET" });
    if (response.status >= 400)
        throw new Error(
            `Request to ${url} failed with status code ${response.status}`,
        );

    const json: unknown = response.json;
    const doc =
        json !== null && typeof json === "object"
            ? (Object.values(json)[0] as
                  | {
                        headline?: string;
                        content?: string;
                        errors?: string[];
                    }
                  | undefined)
            : undefined;
    if (doc === undefined || typeof doc.content !== "string")
        throw new Error(
            `Request to ${url} returned no content${doc?.errors ? `: ${doc.errors.join("; ")}` : ""}`,
        );

    return {
        headline: doc.headline ?? "",
        // The content starts with <link rel="stylesheet"> tags for the site's
        // own styles; drop them so they are not loaded into Obsidian.
        body: doc.content.replace(/<link\b[^>]*>/gi, ""),
    };
}
