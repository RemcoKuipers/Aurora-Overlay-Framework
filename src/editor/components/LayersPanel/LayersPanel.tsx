import {useEditorStore} from "../../store/useEditorStore.ts";
import "./LayersPanel.css";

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

    const activeScene = project.scenes[0];

    return (
        <section className="layers-panel">
        <h2 className="layers-panel__title">Layers</h2>

            <div className="layers-panel__list">
        {activeScene?.widgetInstances.map((instance) => {
            const widget = project.widgets.find(
                (widget) => widget.id === instance.widgetId
            );

            if (!widget) {
                return null;
            }

            const isSelected =
                selectedWidgetInstanceId === instance.id;

            return (
                <button
                    key={instance.id}
            type="button"
            className={`layers-panel__item ${
                isSelected
                    ? "layers-panel__item--selected"
                    : ""
            }`}
            onClick={() => selectWidgetInstance(instance.id)}
        >
            <span className="layers-panel__name">
                {widget.type}
                </span>
                </button>
        );
        })}
    </div>
    </section>
);
}