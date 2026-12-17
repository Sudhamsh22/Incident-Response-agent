# Synthetic incident dataset

The corpus contains **40 original fictional incidents**, not copied customer logs. Five services × four failure families × two past occurrences produces forty memories. Each memory contains one failed attempt and one successful fix, timestamps, service context, and an explicit synthetic flag. Three additional fictional alerts start open.

| Family                            | Observable evidence                                       | Successful fixture remedy                          | Failed fixture remedy                       |
| --------------------------------- | --------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------- |
| Connection pool exhaustion        | HikariPool timeout, no idle connections, waiting requests | Release leaked connections and configure lifetimes | Restart all application pods                |
| Expired certificate               | x509 expiry, TLS handshake failure                        | Renew the certificate and reload configuration     | Disable certificate verification            |
| Incompatible deploy configuration | Config validation errors and crash loops                  | Roll back and validate the schema                  | Raise the memory limit                      |
| Poison message                    | Repeated deserialization at one offset, rising lag        | Quarantine the message and bound retries           | Add consumers without isolating the message |

These are teaching examples, not universal production runbooks. The exact generation recipe is in `backend/data.py`.

## Public context

Public postmortems informed the broader themes of dependency saturation and unsafe rollout assumptions:

- [Slack’s January 4, 2021 outage](https://slack.engineering/slacks-outage-on-january-4th-2021/): network capacity and cascading service disruption.
- [Cloudflare’s July 2, 2019 outage](https://blog.cloudflare.com/details-of-the-cloudflare-outage-on-july-2-2019/): a configuration rollout can cause a wide outage.
- [GitHub’s October 21, 2018 incident report](https://blog.github.com/news-insights/company-news/october21-incident-report/): network partition and database failure.

The fixture root causes, failed attempts, commands, timings, and fixes are invented. They do **not** claim to reproduce these companies’ events. This first dataset has deliberately limited diversity; a credible real-world evaluation needs independent incidents, richer failure families, and blinded human labels.

## Holdouts and scoring

Ten separately worded alerts are excluded from the retained corpus. The local evaluator compares the top diagnosis title with the expected failure-family title, checks recommended fixes against the labeled failed remedy, and validates every citation against the recalled incident IDs. The input family label is used only by the scorer: local retrieval and diagnosis read alert text, not that label.

The local engine recognizes the same four fixture families using keywords. It is expected to score well on this small synthetic set. Its result is a reproducible functional check, not an estimate of generalization, Hindsight quality, or LLM reasoning. Live cloud evaluation remains to be done with credentials and a broader dataset.
