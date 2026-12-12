import {
  LanguageSupport,
  LRLanguage,
  styleTags,
  tags as tag,
} from "@vuu-ui/vuu-codemirror";
import { parser } from "./generated/column-parser";

const columnExpressionLanguage = LRLanguage.define({
  name: "VuuColumnExpression",
  parser: parser.configure({
    props: [
      styleTags({
        Column: tag.attributeValue,
        Function: tag.variableName,
        String: tag.string,
        Or: tag.emphasis,
        Operator: tag.operator,
      }),
    ],
    // biome-ignore lint/suspicious/noExplicitAny: parser type does not match the LRLanguage define signature
  }) as any,
});

export const columnExpressionLanguageSupport = () => {
  return new LanguageSupport(
    columnExpressionLanguage /*, [exampleCompletion]*/,
  );
};
