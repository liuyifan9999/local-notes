import {
  BlockNoteSchema,
  defaultBlockSpecs,
  filterSuggestionItems,
  insertOrUpdateBlockForSlashMenu,
} from '@blocknote/core'
import { zh } from '@blocknote/core/locales'
import {
  createReactBlockSpec,
  useCreateBlockNote,
  getDefaultReactSlashMenuItems,
  SuggestionMenuController,
} from '@blocknote/react'
import { BlockNoteView } from '@blocknote/mantine'
import { ChartSpline } from 'lucide-react'
import '@blocknote/mantine/style.css'

const x = (a: number) => 320 + 72 * a
const y = (v: number) => 245 - 48 * v
const ticks = [-4, -3, -2, -1, 0, 1, 2, 3, 4]
const fmt = (v: number) => String(+v.toFixed(2)).replace('-', '−')

function Plot({ a, change }: { a: number; change: (a: number) => void }) {
  const color = '#b3542d'
  return (
    <figure className="plot" contentEditable={false}>
      <svg
        viewBox="0 0 640 306"
        role="img"
        aria-label={
          '抛物线 y = x² 在 x = ' + a + ' 处的切线，斜率 ' + fmt(2 * a)
        }
      >
        {ticks.map((v) => (
          <g key={v}>
            <path
              d={'M' + x(v) + ' 10V296'}
              stroke={v ? '#eaeae7' : '#afafab'}
            />
            {v !== 0 && (
              <text x={x(v)} y="263" textAnchor="middle">
                {fmt(v)}
              </text>
            )}
            {v >= -1 && (
              <>
                <path
                  d={'M10 ' + y(v) + 'H630'}
                  stroke={v ? '#eaeae7' : '#afafab'}
                />
                <text x="308" y={y(v) + (v === 0 ? 18 : 5)} textAnchor="end">
                  {fmt(v)}
                </text>
              </>
            )}
          </g>
        ))}

        <path
          d={
            'M' +
            x(-2.5) +
            ' ' +
            y(6.25) +
            ' Q320 ' +
            y(-6.25) +
            ' ' +
            x(2.5) +
            ' ' +
            y(6.25)
          }
          fill="none"
          stroke="#326888"
          strokeWidth="2.7"
        />
        <path
          d={
            'M0 ' +
            y((-640 * a) / 72 - a * a) +
            ' L640 ' +
            y((640 * a) / 72 - a * a)
          }
          stroke={color}
          strokeWidth="2.2"
        />
        <path
          d={'M' + x(a) + ' ' + y(a * a) + 'V245'}
          stroke={color}
          strokeDasharray="4 4"
        />
        <circle
          cx={x(a)}
          cy={y(a * a)}
          r="5.5"
          fill={color}
          stroke="white"
          strokeWidth="2"
        />
        <text
          x={x(a) + (a >= 0 ? -13 : 13)}
          y={y(a * a) - 13}
          textAnchor={a >= 0 ? 'end' : 'start'}
          style={{ fill: color, fontStyle: 'italic', fontSize: 16 }}
        >
          P
        </text>
        <text x="625" y="234">
          x
        </text>
        <text x="330" y="21">
          y
        </text>
        <text x="25" y="34" style={{ fill: '#326888', fontSize: 17 }}>
          y = x²
        </text>
      </svg>
      <figcaption
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <span>a = {fmt(a)}</span>
        <input
          type="range"
          aria-label="切点横坐标"
          min="-2"
          max="2"
          step="0.05"
          value={a}
          onChange={(e) => change(Number(e.target.value))}
        />
        <span>切线斜率　{fmt(2 * a)}</span>
      </figcaption>
    </figure>
  )
}

const tangent = createReactBlockSpec(
  { type: 'tangent', propSchema: { at: { default: 1 } }, content: 'none' },
  {
    render: ({ block, editor }) => (
      <Plot
        a={block.props.at}
        change={(at) => editor.updateBlock(block, { props: { at } })}
      />
    ),
  },
)
const { file, video, audio, ...basic } = defaultBlockSpecs
const schema = BlockNoteSchema.create({
  blockSpecs: { ...basic, tangent: tangent() },
})
export type Blocks = (typeof schema.PartialBlock)[]
async function upload(file: File) {
  if (
    !['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(
      file.type,
    ) ||
    file.size > 2 * 1024 * 1024
  ) {
    alert('请使用 2 MiB 以内的 PNG、JPEG、GIF 或 WebP 图片')
    throw new Error('不支持此文件')
  }
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

export default function Editor({
  blocks,
  onChange,
}: {
  blocks: Blocks
  onChange: (blocks: Blocks) => void
}) {
  const editor = useCreateBlockNote({
    schema,
    initialContent: blocks,
    dictionary: zh,
    uploadFile: upload,
  })
  return (
    <BlockNoteView
      theme="light"
      editor={editor}
      slashMenu={false}
      onChange={() => onChange(editor.document)}
    >
      <SuggestionMenuController
        triggerCharacter="/"
        getItems={async (q) =>
          filterSuggestionItems(
            [
              ...getDefaultReactSlashMenuItems(editor),
              {
                title: '抛物线与切线',
                subtext: '调节切点，观察斜率',
                aliases: ['graph', 'tangent', '函数', '切线'],
                group: '交互图形',
                icon: <ChartSpline size={18} />,
                onItemClick: () =>
                  insertOrUpdateBlockForSlashMenu(editor, { type: 'tangent' }),
              },
            ],
            q,
          )
        }
      />
    </BlockNoteView>
  )
}
