'use client';
import { useEffect } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';

const toDoc = (s: string) => ({
  type: 'doc',
  content: s.split('\n').map((l) => ({
    type: 'paragraph',
    content: l ? [{ type: 'text', text: l }] : [],
  })),
});

export default function Editor({ value, onChange }: { value: string; onChange: (s: string) => void }) {
  const editor = useEditor({
    extensions: [StarterKit],
    content: toDoc(value),
    immediatelyRender: false,
    editorProps: {
      attributes: {
        'aria-label': 'Draft brief',
      },
    },
    onUpdate: ({ editor }) => onChange(editor.getText({ blockSeparator: '\n' })),
  });

  useEffect(() => {
    if (editor && editor.getText({ blockSeparator: '\n' }) !== value) {
      editor.commands.setContent(toDoc(value));
    }
  }, [editor, value]);

  return <EditorContent editor={editor} />;
}
