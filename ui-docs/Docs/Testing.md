# Testing Vuu apps

How to test screens built with Vuu components, without a Vuu server. The same tools test the components themselves.

| You want to test                                              | Use                                                                            |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| What a user sees and does                                     | [A component test](https://finos.github.io/vuu/ui-docs/Docs/Testing/ComponentTests.md), with Playwright in a real browser |
| A table, menu or chart, without depending on its HTML         | [Page objects](https://finos.github.io/vuu/ui-docs/Docs/Testing/PageObjects.md)                                           |
| A function: a filter, a calculation, a row conversion         | [A unit test](https://finos.github.io/vuu/ui-docs/Docs/Testing/UnitTests.md), with Vitest                                 |
| A screen with exact values, or what it does when a call fails | [Your own test data](https://finos.github.io/vuu/ui-docs/Docs/Testing/TestData.md)                                        |

Test a component in a browser rather than in a simulated one such as happy-dom or jsdom. A `Table` works out which rows and columns to draw from its measured size, and a simulated browser has no layout to measure.

## Chapters

- [Component tests](https://finos.github.io/vuu/ui-docs/Docs/Testing/ComponentTests.md): running a component on test data, and testing it with Playwright.
- [Page objects](https://finos.github.io/vuu/ui-docs/Docs/Testing/PageObjects.md): `PwTable`, `PwContextMenu`, `PwChart` and others, and writing your own.
- [Unit tests](https://finos.github.io/vuu/ui-docs/Docs/Testing/UnitTests.md): testing logic, and how it behaves with a data source.
- [Test data](https://finos.github.io/vuu/ui-docs/Docs/Testing/TestData.md): what is fixed and what is random in the test modules, and testing errors.

Edit sessions have a page of their own: [Testing](https://finos.github.io/vuu/ui-docs/Docs/DataEditing/Testing.md) in the Data editing guide.
