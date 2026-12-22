"""Tests for liturgical calendar iCal generation."""

import datetime
import unittest

import generate_ical
from icalendar import Calendar


class GenerateIcalTests(unittest.TestCase):
    def test_filters_events_older_than_60_days(self) -> None:
        now = datetime.datetime(2026, 12, 22, 12, 0, 0, tzinfo=datetime.UTC)
        events = [
            {
                "Date": "2026-10-22",
                "Description": "Too Old (61 days ago)",
                "Solemnity": "",
                "Holyday of Obligation": "",
                "Feast": "",
            },
            {
                "Date": "2026-10-23",
                "Description": "Boundary Event (60 days ago)",
                "Solemnity": "",
                "Holyday of Obligation": "",
                "Feast": "",
            },
            {
                "Date": "2026-12-25",
                "Description": "The Nativity of the Lord (Christmas)",
                "Solemnity": "true",
                "Holyday of Obligation": "true",
                "Feast": "",
            },
            {
                "Date": "2027-01-10",
                "Description": "The Baptism of the Lord",
                "Solemnity": "",
                "Holyday of Obligation": "",
                "Feast": "true",
            },
        ]

        ics_text = generate_ical.build_ical(events, now)
        parsed = Calendar.from_ical(ics_text)
        summaries = [str(component.get("summary")) for component in parsed.walk("VEVENT")]

        self.assertEqual(
            summaries,
            [
                "Boundary Event (60 days ago)",
                "The Nativity of the Lord (Christmas) (Holyday of Obligation)",
                "The Baptism of the Lord",
            ],
        )

    def test_invalid_date_still_raises(self) -> None:
        now = datetime.datetime(2026, 12, 22, 12, 0, 0, tzinfo=datetime.UTC)
        events = [
            {
                "Date": "not-a-date",
                "Description": "Broken",
                "Solemnity": "",
                "Holyday of Obligation": "",
                "Feast": "",
            }
        ]
        with self.assertRaises(ValueError):
            generate_ical.build_ical(events, now)


if __name__ == "__main__":
    unittest.main()
