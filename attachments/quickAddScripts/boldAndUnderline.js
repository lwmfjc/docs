
// QuickAdd Macro: Toggle Triple Asterisk Markdown with Smart Replacement
// 功能：对选中的文本前面和后面各添加***，如果没有选中文本且光标前后各是***，删除******
// 新增功能：选中文本时，将[数字]、(数字)或①-㊿替换为对应的译文内容

module.exports = {
    entry: start,
    settings: {
        name: "Toggle Triple Asterisk Markdown",
        author: "Your Name",
        description: "为选中文本添加或删除***标记，或智能替换[数字]、(数字)或①-㊿为译文内容"
    }
};

async function start(quickAddApi) {
    const editor = app.workspace.activeEditor?.editor;
    if (!editor) {
        new Notice("请在编辑器中运行此宏");
        return;
    }

    let selection = editor.getSelection();

    // 清理每行首尾空格
    selection = selection
        .split('\n')
        .map(line => line.replace(/^\s+|\s+$/g, ''))
        .join('\n');

    const cursor = editor.getCursor();

    // 情况1：有选中文本
    if (selection) {
        const selectionStart = editor.getCursor('from');
        const selectionEnd = editor.getCursor('to');

        let processedText = selection;
        let hasTranslationReplacement = false;

        // 如果包含[数字]、(数字)或①-㊿，尝试查找对应译文
        if (/\[\d+\]|\(\d+\)|[\u2460-\u2473\u3251-\u325F\u32B1-\u32BF]/.test(processedText)) {

            const translationMap = buildTranslationMap(selection);

            if (Object.keys(translationMap).length > 0) {

                const separated = separateOriginalAndTranslation(selection);

                if (separated.originalContent) {

                    // 对每一行单独处理
                    const originalLines = separated.originalContent.split('\n');

                    const processedLines = originalLines.map(line => {
                        if (line.trim() === '') return line;

                        const parts = line.split(/(\[\d+\]|\(\d+\)|[\u2460-\u2473\u3251-\u325F\u32B1-\u32BF])/);

                        let processedLine = parts.map((part, index) => {

                            if (part.match(/\[(\d+)\]/)) {
                                const number = part.match(/\[(\d+)\]/)[1];
                                if (translationMap[number]) {
                                    hasTranslationReplacement = true;
                                    return ` ${translationMap[number]} `;
                                }
                            }
                            else if (part.match(/\((\d+)\)/)) {
                                const number = part.match(/\((\d+)\)/)[1];
                                if (translationMap[number]) {
                                    hasTranslationReplacement = true;
                                    return ` ${translationMap[number]} `;
                                }
                            }
                            else if (part.match(/[\u2460-\u2473\u3251-\u325F\u32B1-\u32BF]/)) {
                                const symbol = part;
                                if (translationMap[symbol]) {
                                    hasTranslationReplacement = true;
                                    return ` ${translationMap[symbol]} `;
                                }
                            }

                            return part.trim() ? `***${part}***` : part;

                        }).join('');

                        return processedLine;
                    });

                    const processedOriginal = processedLines.join('\n');

                    processedText = separated.originalStart + processedOriginal + separated.originalEnd +
                                   separated.translationStart + '\n\n';
                }

            } else {

                // 没有找到译文映射，对每一行单独替换角标
                const lines = processedText.split('\n');

                const processedLines = lines.map(line => {
                    if (line.trim() === '') return line;
                    return line.replace(/\[\d+\]|\(\d+\)|[\u2460-\u2473\u3251-\u325F\u32B1-\u32BF]/g, '***  ***');
                });

                processedText = processedLines.join('\n');
            }
        }

        // 如果没有进行译文替换，执行标记切换
        if (!hasTranslationReplacement && !/\[\d+\]|\(\d+\)|[\u2460-\u2473\u3251-\u325F\u32B1-\u32BF]/.test(selection)) {

            const lines = processedText.split('\n');

            // 判断所有非空行是否都已经被***包围
            const allBold = lines
                .filter(line => line.trim() !== '')
                .every(line => {
                    let content = line;

                    // 忽略末尾空格
                    if (content.endsWith(' ')) {
                        content = content.slice(0, -1);
                    }

                    return content.startsWith('***') && content.endsWith('***');
                });

            if (allBold) {

                // 逐行取消标记
                const processedLines = lines.map(line => {
                    if (line.trim() === '') return line;

                    let content = line;

                    // 移除末尾空格
                    if (content.endsWith(' ')) {
                        content = content.slice(0, -1);
                    }

                    // 移除两侧的***
                    return content.slice(3, -3);
                });

                const newText = processedLines.join('\n');

                editor.replaceSelection(newText);

                editor.setSelection(
                    { line: selectionStart.line, ch: selectionStart.ch },
                    { line: selectionStart.line, ch: selectionStart.ch + newText.length }
                );

            } else {

                // 标点符号正则
                const punctuation = /[，。！？；：、,.!?;:…—～·﹏﹑﹔﹕﹖﹗＂＇"'`~\-)\]}>）】》」』〕〉〗〙〛］｝”’」』]$/;

                // 逐行添加标记
                const processedLines = lines.map(line => {

                    // 空行保持不变
                    if (line.trim() === '') return line;

                    // 判断当前行最后一个字符是否为标点符号
                    const needSpace = punctuation.test(line);

                    return `***${line}***${needSpace ? " " : ""}`;
                });

                const newText = processedLines.join('\n');

                editor.replaceSelection(newText);

                // 重新选中处理后的文本
                editor.setSelection(
                    { line: selectionStart.line, ch: selectionStart.ch },
                    { line: selectionStart.line, ch: selectionStart.ch + newText.length }
                );
            }

        } else {

            // 如果进行了译文替换，直接替换文本
            editor.replaceSelection(processedText);

            // 重新选中处理后的文本
            editor.setSelection(
                { line: selectionStart.line, ch: selectionStart.ch },
                { line: selectionStart.line, ch: selectionStart.ch + processedText.length }
            );
        }

        return;
    }

    // 情况2：没有选中文本，检查光标是否在******中间
    const lineContent = editor.getLine(cursor.line);
    const pos = cursor.ch;

    // 检查光标前后各有三个*
    if (
        pos >= 3 &&
        lineContent.substring(pos - 3, pos) === "***" &&
        lineContent.substring(pos, pos + 3) === "***"
    ) {

        // 删除前后的***
        const newLineContent = lineContent.substring(0, pos - 3) +
                              lineContent.substring(pos + 3);

        editor.setLine(cursor.line, newLineContent);

        // 将光标移动到删除后的位置
        editor.setCursor({ line: cursor.line, ch: pos - 3 });

    } else {

        // 插入******并将光标放在中间
        editor.replaceSelection("******");

        editor.setCursor({ line: cursor.line, ch: cursor.ch + 3 });
    }
}


// 分离原文和译文部分，支持结构A和结构B
function separateOriginalAndTranslation(fullText) {
    const lines = fullText.split('\n');
    let originalContent = '';
    let translationContent = '';
    let translationMarkerLine = '';

    let foundTranslationMarker = false;
    const originalLines = [];
    const translationLines = [];

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        // 结构A：译文或注释标记
        // 结构B：Markdown分隔线 * * *
        if (
            (
                line.includes('【译文】') ||
                line.includes('［注释］') ||
                line.includes('【注释】') ||
                /^\s*\*\s+\*\s+\*\s*$/.test(line)
            ) &&
            !foundTranslationMarker
        ) {
            foundTranslationMarker = true;
            translationMarkerLine = line;
            continue;
        }

        if (!foundTranslationMarker) {
            originalLines.push(line);
        } else {
            translationLines.push(line);
        }
    }

    // 处理原文内容
    originalContent = originalLines.join('\n');
    originalContent = originalContent.replace(/^\n+/, '').replace(/\n+$/, '');

    // 处理译文/注释内容
    translationContent = translationLines.join('\n');
    translationContent = translationContent.replace(/^\n+/, '').replace(/\n+$/, '');

    return {
        originalStart: '',
        originalContent,
        originalEnd: foundTranslationMarker ? '\n\n' + translationMarkerLine + '\n' : '',
        translationStart: '',
        translationContent,
        translationEnd: ''
    };
}


// 构建译文映射表 - 从译文部分构建
function buildTranslationMap(selectedText) {
    const translationMap = {};

    try {
        const separated = separateOriginalAndTranslation(selectedText);

        if (!separated.translationContent) return translationMap;

        // 匹配[数字]、(数字)和①-㊿
        const translationRegex = /(?:\[(\d+)\]|\((\d+)\)|([\u2460-\u2473\u3251-\u325F\u32B1-\u32BF]))([^\n\r\[\]]*)/g;
        let match;

        while ((match = translationRegex.exec(separated.translationContent)) !== null) {
            const numberBracket = match[1];
            const numberParenthesis = match[2];
            const symbol = match[3];
            let content = match[4].trim();

            // 清理内容，移除开头和结尾的标点
            content = content.replace(/^[：:，,。\.\s]+/, '').replace(/[，,。\.\s]+$/, '');

            if (content && content.length > 0) {
                if (numberBracket) {
                    translationMap[numberBracket] = content;
                } else if (numberParenthesis) {
                    translationMap[numberParenthesis] = content;
                } else if (symbol) {
                    translationMap[symbol] = content;
                }
            }
        }

    } catch (error) {
        console.error("构建译文映射表时出错:", error);
    }

    return translationMap;
}
