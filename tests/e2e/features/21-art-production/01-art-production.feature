@art-production
Feature: Art Production
  Artists track characters and props while continuing to use assets in the library.

  Scenario Outline: Manage a production entity using an existing library sprite
    Given I have a project and a sprite for Art Production
    And I am in the "<gallery>" Art Production gallery
    When I create a production "<kind>" with dimension "<dimension>"
    And I change the production status to "Approved"
    And I link the library sprite and set it as the production thumbnail
    Then the production entity should reference the existing sprite as its thumbnail
    When I unlink the library sprite
    Then the production entity should have no linked assets or thumbnail
    When I link the library sprite and set it as the production thumbnail
    And I return to the production gallery and filter by my project, "<dimension>" and "Approved"
    Then the production entity should appear in the filtered gallery
    When I filter the production gallery by dimension "<other dimension>"
    Then the production entity should be absent from the filtered gallery
    When I filter the production gallery by dimension "<dimension>"
    And I delete the production entity from the gallery
    Then the production entity should be gone and the library sprite should remain

    Examples:
      | gallery    | kind      | dimension | other dimension |
      | Characters | Character | 2D        | 3D              |
      | Props      | Prop      | 3D        | 2D              |
