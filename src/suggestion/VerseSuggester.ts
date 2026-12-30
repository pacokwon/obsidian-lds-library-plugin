import {
    Editor,
    EditorPosition,
    EditorSuggest,
    EditorSuggestContext,
    EditorSuggestTriggerInfo,
    TFile,
} from "obsidian";
import LdsLibraryPlugin from "@/LdsLibraryPlugin";
import { isAvailableLanguage } from "@/lang";
import { VerseSuggestion } from "./VerseSuggestion";

const FULL_VERSE_REG =
    /^:(?:\[(\w{3})\]\s+)?([1-4]?[A-Za-z .&-]{3,}) (\d{1,3})(?:\s+|:)(\d+(?:-\d+)?(?:,\s*\d+(?:-\d+)?)*):$/i;
//      3-letter lang       Book                   Chapter  Separator  Verse Range

/**
 * References pasted from the Church website use typographic characters: an
 * en dash in verse ranges ("Matthew 8:2–3") and sometimes a non-breaking
 * space between book and chapter. Map them to the plain hyphen and space the
 * parser expects. Every replacement is one character for one, so positions
 * in the normalised text match the original.
 */
function normalizeReference(text: string): string {
    return text
        .replace(/[\u2012\u2013\u2014\u2212]/g, "-")
        .replace(/\u00a0/g, " ");
}

export class VerseSuggester extends EditorSuggest<VerseSuggestion> {
    constructor(public plugin: LdsLibraryPlugin) {
        super(plugin.app);
    }

    onTrigger(
        cursor: EditorPosition,
        editor: Editor,
        _: TFile | null,
    ): EditorSuggestTriggerInfo | null {
        const currentContent = normalizeReference(
            editor.getLine(cursor.line).substring(0, cursor.ch),
        );
        const match = currentContent.match(FULL_VERSE_REG)?.[0];

        if (!match) return null;

        return {
            start: {
                line: cursor.line,
                ch: currentContent.lastIndexOf(match),
            },
            end: cursor,
            query: match,
        };
    }

    async getSuggestions(
        context: EditorSuggestContext,
    ): Promise<VerseSuggestion[]> {
        const { language: preferredLanguage } = this.plugin.settings;
        const { query } = context;

        const fullMatch = normalizeReference(query).match(FULL_VERSE_REG);

        if (fullMatch === null) return [];

        const language = fullMatch[1] ?? preferredLanguage;
        if (!isAvailableLanguage(language))
            throw new Error(`${language} is not a valid language option`);

        const book = fullMatch[2];
        const chapter = Number(fullMatch[3]);
        // "15, 17" as the website writes it; the parser and URL want "15,17".
        const verseString = fullMatch[4].replace(/\s+/g, "");

        const suggestion = await VerseSuggestion.create(
            book,
            chapter,
            verseString,
            language,
        );
        return [suggestion];
    }

    renderSuggestion(suggestion: VerseSuggestion, el: HTMLElement): void {
        suggestion.render(el);
    }

    selectSuggestion(
        suggestion: VerseSuggestion,
        _: MouseEvent | KeyboardEvent,
    ): void {
        if (!this.context) return;

        this.context.editor.replaceRange(
            suggestion.getReplacement(),
            this.context.start,
            this.context.end,
        );
    }

    expandRange(range: string): number[] {
        const [s, e] = range.split("-");

        let start = Number(s.trim());
        let end = Number(e.trim());

        const result = [];

        for (let i = start; i <= end; i++) {
            result.push(i);
        }
        return result;
    }

    parseVerses(input: string): number[] {
        const items = input.split(",");
        let result: number[] = [];

        for (const item of items) {
            if (item.includes("-")) {
                result = result.concat(this.expandRange(item));
            } else {
                result.push(Number(item));
            }
        }
        const uniqueArray = Array.from(new Set(result));
        return uniqueArray;
    }
}
