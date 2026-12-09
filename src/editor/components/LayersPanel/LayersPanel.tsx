import {useEditorStore} from "../../store/useEditorStore.ts";
import "./LayersPanel.css";

const CANVAS_WIDTH = 1920;
const CANVAS_HEIGHT = 1080;

export function LayersPanel() {
    const project = useEditorStore(
        (state) => state.project
    );

    const selectedWidgetInstanceId = useEditorStore(
        (state) => state.selectedWidgetInstanceId
    );

    const selectWidgetInstance = useEditorStore(
        (state) => state.selectWidgetInstance
    );

    const updateWidgetPosition = useEditorStore(
        (state) => state.updateWidgetPosition
    )

    const toggleWidgetVisibility = useEditorStore(
        (state) => state.toggleWidgetVisibility
    );

    const moveWidgetForward = useEditorStore(
        (state) => state.moveWidgetForward
    );

    const moveWidgetBackward = useEditorStore(
        (state) => state.moveWidgetBackward
    );

    const toggleWidgetLock = useEditorStore(
        (state) => state.toggleWidgetLock
    );

    const activeScene = project.scenes[0];

    const selectedInstance = activeScene?.widgetInstances.find(
        (instance) => instance.id === selectedWidgetInstanceId
    );

    function handleReturnToCanvas() {
        if (!selectedWidgetInstanceId || !activeScene) {
            return;
        }

        const instance = activeScene.widgetInstances.find(
            (instance) => instance.id === selectedWidgetInstanceId
        );

        // Prevent repositioning locked widgets.
        if (!instance || instance.locked) {
            return;
        }

        const {x, y} = instance.position;
        const {width, height} = instance.size;

        const maxX = Math.max(0, CANVAS_WIDTH - width);
        const maxY = Math.max(0, CANVAS_HEIGHT - height);

        const newX = Math.max(0, Math.min(x, maxX));
        const newY = Math.max(0, Math.min(y, maxY));

        if (newX === x && newY === y) {
            return;
        }

        updateWidgetPosition(instance.id, newX, newY);
    }

    const sortedInstances = [...(activeScene?.widgetInstances ?? [])]
        .sort((a, b) => b.layer - a.layer);

    return (
        <section className="layers-panel">
            <h2 className="layers-panel__title">Layers</h2>

            <div className="layers-panel__list">
                {sortedInstances.map((instance, index) => {
                const widget = project.widgets.find(
                (widget) => widget.id === instance.widgetId
                );

                if (!widget) {
                return null;
            }

                const isSelected =
                selectedWidgetInstanceId === instance.id;

                return (
                <div
                key={instance.id}
                 className={`layers-panel__item ${
                     isSelected ? "layers-panel__item--selected" : ""
                 }`}
            >
                <button
                    type="button"
                    className="layers-panel__select"
                    onClick={() => selectWidgetInstance(instance.id)}
                    aria-pressed={isSelected}
                >
        <span className="layers-panel__name">
            {widget.type}
        </span>
                </button>

                <button
                    type="button"
                    className="layers-panel__visibility"
                    onClick={() => toggleWidgetVisibility(instance.id)}
                    aria-label={`${instance.visible ? "Hide" : "Show"} ${widget.type}`}
                    aria-pressed={instance.visible}
                    title={instance.visible ? "Hide widget" : "Show widget"}
                >
                    {instance.visible ? "👁" : "🚫"}
                </button>

                    <button
                        type="button"
                        className="layers-panel__lock"
                        onClick={() => toggleWidgetLock(instance.id)}
                        aria-label={`${instance.locked ? "Unlock" : "Lock"} ${widget.type}`}
                        aria-pressed={instance.locked}
                        title={instance.locked ? "Unlock widget" : "Lock widget"}
                    >
                        {instance.locked ? "🔒" : "🔓"}
                    </button>

                <button
                    type="button"
                    className="layers-panel__order-button"
                    onClick={() => moveWidgetForward(instance.id)}
                    disabled={index === 0}
                    aria-label={`Move ${widget.type} forward`}
                    title="Move forward"
                >
                    ▲
                </button>

                <button
                    type="button"
                    className="layers-panel__order-button"
                    onClick={() => moveWidgetBackward(instance.id)}
                    disabled={index === sortedInstances.length - 1}
                    aria-label={`Move ${widget.type} backward`}
                    title="Move backward"
                >
                    ▼
                </button>
            </div>
            );
            })}
        </div>

    <button
        type="button"
        className="layers-panel__return-button"
        onClick={handleReturnToCanvas}
        disabled={!selectedInstance || selectedInstance.locked}
        title={
            selectedInstance?.locked
                ? "Unlock the widget to change its position"
                : "Return the selected widget to the canvas"
        }
    >
        ↩ Return to Canvas
    </button>
</section>
)
    ;
}