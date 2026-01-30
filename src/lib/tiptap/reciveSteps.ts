import { Step } from '@tiptap/pm/transform';
import type { Editor } from '@tiptap/core';
import * as collab from '@tiptap/pm/collab';

export function receiveSteps(editor: Editor, steps: Step[], clientIds: (string | number)[]) {
	editor.view.dispatch(
		collab.receiveTransaction(editor.state, steps, clientIds, {
			mapSelectionBackward: true
		})
	);
}
