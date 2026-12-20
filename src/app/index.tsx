/**
 *
 * App
 *
 * This component is the skeleton around the actual pages, and should only
 * contain code that should be seen on all pages. (e.g. navigation bar)
 */

import * as React from 'react';
import { Helmet } from 'react-helmet-async';
import { Switch, Route, BrowserRouter } from 'react-router-dom';

import { GlobalStyle } from 'styles/global-styles';

import { HomePage } from './pages/HomePage/Loadable';
import { StudioPage } from './pages/StudioPage/Loadable';
import { NotFoundPage } from './components/NotFoundPage/Loadable';
import { useTranslation } from 'react-i18next';

export function App() {
  const { i18n } = useTranslation();
  return (
    <BrowserRouter>
      <Switch>
        <Route exact path="/studio" component={StudioPage} />
        <Route>
          <div className="flex min-h-screen items-center justify-center px-4 py-10">
            <Switch>
              <Route exact path="/" component={HomePage} />
              <Route component={NotFoundPage} />
            </Switch>
          </div>
        </Route>
      </Switch>
      <Helmet
        titleTemplate="%s"
        defaultTitle="Kanjer"
        htmlAttributes={{ lang: i18n.language }}
      >
        <meta
          name="description"
          content="Generate Kanjer competency PDF reports from a class CSV."
        />
      </Helmet>

      <GlobalStyle />
    </BrowserRouter>
  );
}
