# Discord Ticket Bot

This bot lets members open ticket channels from a dropdown and routes them into parent categories by request type. Staff roles are granted access so they can respond directly in the ticket.

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy the example environment file:

   ```bash
   cp .env.example .env
   ```

3. Fill in the values in `.env`.

4. Start the bot:

   ```bash
   npm start
   ```

## Usage

- Run `/ticket` to open the ticket type dropdown.
- Select a type to create a private ticket channel under the matching parent category.
- Staff can use the **Close Ticket** button to delete the channel.

## Notes

- `TICKET_STAFF_ROLE_IDS` accepts a comma-separated list of role IDs.
- `TICKET_PARENT_*` values should be the category IDs you want each type to live under.
